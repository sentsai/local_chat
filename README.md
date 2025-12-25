# Local Chat Application

## Overview
A web-based chat application designed for local network communication. It enables users to communicate in real-time through private and group chats without requiring an internet connection.

## Features
- Real-time messaging between users on the same local network
- Private and group chat capabilities
- User identification through aliases (no password required)
- Chat history persistence
- Responsive web interface

## Tech Stack
- **Backend**: Python/Flask with Flask-SocketIO and SQLite
- **Frontend**: React/TypeScript with Socket.IO client and Material UI
- **Real-time Communication**: WebSocket via Socket.IO
- **Database**: SQLite for data persistence

## Prerequisites
- Python 3.7+
- Node.js and npm (for frontend development)

## Installation

### Backend Setup
1. Clone the repository
2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the application:
   ```bash
   python app.py
   ```
   The backend will start on port 5000.

### Frontend Setup (Optional)
1. Install Node.js dependencies:
   ```bash
   npm install
   ```
2. Start the development server:
   ```bash
   npm start
   ```
   The frontend will start on port 3000.

## API Endpoints
- `POST /api/users` - Register a new user with an alias
- `GET /api/users` - Get list of online users
- `GET /api/chats` - Get user's chats
- `POST /api/chats/group` - Create a new group chat
- `GET /api/chats/messages/<chatId>` - Get messages for a specific chat
- `POST /api/chats/messages` - Send a new message

## Usage
1. Start the backend server
2. Users on the same local network can access the application at the host machine's IP address
3. Enter an alias to join the chat
4. View online users in the lobby
5. Create private or group chats
6. Send and receive messages in real-time

## Configuration
The application can be configured through environment variables:
- `PORT` - Port for the backend server (default: 5000)
- `HOST` - Host for the backend server (default: 0.0.0.0)

## Testing
The application includes several testing options:
1. Direct API testing with the provided test_api.html file
2. Using curl or Postman to test API endpoints
3. Running the test_api.py script for automated testing

## Troubleshooting
- Ensure all users are on the same local network
- Check that port 5000 is not blocked by firewall
- Verify that the backend server is running before accessing the frontend
- If using the frontend, ensure both backend and frontend servers are running

## Version
V1.0