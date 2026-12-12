#!/bin/bash
# MongoDB initialization script for single-node replica set with auth

set -e

echo "Starting MongoDB initialization..."

# Write passwords to temp files to avoid shell escaping issues
echo -n "${MONGO_ROOT_PASSWORD}" > /tmp/root_pass.txt
echo -n "${MONGO_APP_PASSWORD}" > /tmp/app_pass.txt
echo -n "${MONGO_INITDB_ROOT_USERNAME:-admin}" > /tmp/root_user.txt
echo -n "${MONGO_APP_USER:-appuser}" > /tmp/app_user.txt
echo -n "${MONGO_INITDB_DATABASE:-connected}" > /tmp/db_name.txt

# Function to check if replica set is already initialized
check_replica_set() {
    mongosh --quiet --eval "try { rs.status().ok } catch(e) { 0 }" 2>/dev/null | grep -q 1
}

# Function to check if root user exists
check_root_user() {
    mongosh --quiet admin --eval "db.getUser('$(cat /tmp/root_user.txt)')" 2>/dev/null | grep -q "$(cat /tmp/root_user.txt)"
}

# If replica set is already initialized and root user exists, skip initialization
if check_replica_set && check_root_user; then
    echo "Replica set already initialized and users exist. Starting mongod with auth..."
    rm -f /tmp/root_pass.txt /tmp/app_pass.txt /tmp/root_user.txt /tmp/app_user.txt /tmp/db_name.txt
    exec mongod --replSet rs0 --bind_ip_all --auth --keyFile /etc/mongo-keyfile/keyfile
fi

# Start mongod in background without auth for initialization
echo "Starting temporary mongod without auth..."
mongod --replSet rs0 --bind_ip_all --keyFile /etc/mongo-keyfile/keyfile --fork --logpath /var/log/mongodb/init.log

# Wait for mongod to start
sleep 5

# Initialize replica set if not already initialized
if ! check_replica_set; then
    echo "Initializing replica set..."
    mongosh --quiet --eval "rs.initiate({_id:'rs0',members:[{_id:0,host:'127.0.0.1:27017'}]})"
    
    # Wait for replica set to be ready
    echo "Waiting for replica set to be ready..."
    for i in {1..30}; do
        if check_replica_set; then
            echo "Replica set initialized successfully"
            break
        fi
        sleep 2
    done
else
    echo "Replica set already initialized"
fi

# Create root user if not exists
if ! check_root_user; then
    echo "Creating root user..."
    mongosh --quiet admin --eval "db.createUser({user: '$(cat /tmp/root_user.txt)', pwd: '$(cat /tmp/root_pass.txt)', roles: ['root']})"
else
    echo "Root user already exists"
fi

# Create application database and user
echo "Creating application database user..."
mongosh --quiet admin -u "$(cat /tmp/root_user.txt)" -p "$(cat /tmp/root_pass.txt)" --eval "db.getSiblingDB('$(cat /tmp/db_name.txt)').createUser({user: '$(cat /tmp/app_user.txt)', pwd: '$(cat /tmp/app_pass.txt)', roles: [{role: 'readWrite', db: '$(cat /tmp/db_name.txt)'}]})" 2>/dev/null || echo "App user may already exist or error occurred"

# Stop the background mongod
echo "Stopping temporary mongod..."
mongod --shutdown --keyFile /etc/mongo-keyfile/keyfile

# Wait for shutdown
sleep 3

# Clean up temp files
rm -f /tmp/root_pass.txt /tmp/app_pass.txt /tmp/root_user.txt /tmp/app_user.txt /tmp/db_name.txt

echo "Initialization complete. Starting mongod with auth..."
exec mongod --replSet rs0 --bind_ip_all --auth --keyFile /etc/mongo-keyfile/keyfile