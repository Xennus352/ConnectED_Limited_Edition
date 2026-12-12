#!/bin/bash
# Custom MongoDB entrypoint for ConnectED
# Handles replica set initialization and user creation with keyFile auth

set -e

if [ -f /data/db/WiredTiger ]; then
    exec mongod --replSet rs0 --bind_ip_all --auth --keyFile /etc/mongo-keyfile/keyfile
fi
echo "Starting ConnectED MongoDB initialization..."

# Start mongod without auth first
mongod --replSet rs0 --bind_ip_all --keyFile /etc/mongo-keyfile/keyfile --fork --logpath /var/log/mongodb/init.log

# Wait for mongod to start
sleep 5

# Initialize replica set
echo "Initializing replica set..."
mongosh --quiet --eval "
try {
    rs.status()
    print('Replica set already initialized')
} catch(e) {
    rs.initiate({_id:'rs0',members:[{_id:0,host:'127.0.0.1:27017'}]})
    print('Replica set initialized')
}
"

# Wait for primary
echo "Waiting for primary..."
for i in {1..30}; do
    if mongosh --quiet --eval "rs.isMaster().ismaster" 2>/dev/null | grep -q true; then
        echo "Primary ready"
        break
    fi
    sleep 2
done

# Create root user
echo "Creating root user..."
mongosh --quiet admin <<EOF
try {
    db.createUser({
        user: '${MONGO_INITDB_ROOT_USERNAME:-admin}',
        pwd: '${MONGO_INITDB_ROOT_PASSWORD}',
        roles: ['root']
    })
    print('Root user created')
} catch(e) {
    if (e.code === 11000) {
        print('Root user already exists')
    } else {
        print('Error creating root user: ' + e)
    }
}
EOF

# Create app user
echo "Creating app user..."
mongosh --quiet admin -u "${MONGO_INITDB_ROOT_USERNAME:-admin}" -p "${MONGO_INITDB_ROOT_PASSWORD}" <<EOF
try {
    db.getSiblingDB('${MONGO_INITDB_DATABASE:-connected}').createUser({
        user: '${MONGO_APP_USER:-appuser}',
        pwd: '${MONGO_APP_PASSWORD}',
        roles: [
            { role: 'readWrite', db: '${MONGO_INITDB_DATABASE:-connected}' }
        ]
    })
    print('App user created')
} catch(e) {
    if (e.code === 11000) {
        print('App user already exists')
    } else {
        print('Error creating app user: ' + e)
    }
}
EOF

# Stop the temporary mongod
echo "Stopping temporary mongod..."
mongod --shutdown --keyFile /etc/mongo-keyfile/keyfile

# Wait for shutdown
sleep 3

echo "Initialization complete. Starting mongod with auth..."
exec mongod --replSet rs0 --bind_ip_all --auth --keyFile /etc/mongo-keyfile/keyfile