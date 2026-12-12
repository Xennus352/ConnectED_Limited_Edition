# -*- coding: utf-8 -*-
"""
Main application entry point for the Connect-Ed platform.
This module initializes the Flask application and defines API routes.
"""
from flask import Flask, request, jsonify, request
from flask import Flask, request, jsonify
from flask_cors import CORS

# Initialize Flask app
app = Flask(__name__)

# Enable CORS for all routes
CORS(app)

# Define API routes
@app.route('/api/hello', methods=['GET'])
def hello():
    return "Hello World!"

if __name__ == '__main__':
    app.run(debug=True)