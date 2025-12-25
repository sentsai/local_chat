# Running the Local Chat Application

This document provides detailed instructions on how to run the Local Chat Application.

## Prerequisites

Before running the application, ensure you have:

- Python 3.7 or higher installed
- Node.js and npm (if running the frontend)

## Running the Backend Server

### 1. Install Dependencies
First, install the required Python packages:

```bash
pip install -r requirements.txt
```

### 2. Start the Backend Server
Run the backend server using:

```bash
python app.py
```

The server will start and display the addresses it's running on, typically:
- `http://127.0.0.1:5000` (localhost)
- `http://[your-local-ip]:5000` (accessible by other devices on the network)

### 3. Backend Configuration
The backend server can be configured using environment variables:

- `PORT`: The port number for the server (default: 5000)
- `HOST`: The host address (default: 0.0.0.0, which makes it accessible on the local network)

Example:
```bash
PORT=8080 python app.py
```

## Running the Frontend (Optional)

### 1. Install Node.js Dependencies
If you want to run the React frontend:

```bash
npm install
```

### 2. Start the Frontend Development Server
```bash
npm start
```

The frontend will start on `http://localhost:3000` and automatically connect to the backend server at `http://localhost:5000`.

## Alternative: Using the Test HTML Page

If you don't want to install Node.js, you can test the backend functionality directly using the provided HTML test page:

1. Start the backend server as described above
2. Open `test_api.html` in your web browser
3. Use the interface to test the API endpoints

## Running Both Backend and Frontend Together

For the complete experience, run both servers:

1. Terminal 1: Start the backend server
   ```bash
   python app.py
   ```

2. Terminal 2: Start the frontend server
   ```bash
   npm start
   ```

3. Access the application at `http://localhost:3000`

## Network Access

To access the application from other devices on the same local network:

1. Find your computer's local IP address:
   - Windows: `ipconfig` in Command Prompt
   - macOS/Linux: `ifconfig` or `ip addr` in Terminal

2. Other users on the network can access the backend API at `http://[your-ip]:5000`
3. If running the frontend, other users can access it at `http://[your-ip]:3000`

## Troubleshooting

### Common Issues:

1. **Port already in use**: Change the port using the `PORT` environment variable
2. **Cannot access from other devices**: Check firewall settings and ensure the port is open
3. **Frontend cannot connect to backend**: Ensure the backend server is running before starting the frontend
4. **Database errors**: The application will create the database file automatically on first run

### Checking Backend Status:

You can verify the backend is running by visiting `http://localhost:5000` in your browser, which should return a simple "Server is running" message.

## Stopping the Servers

To stop either server, press `Ctrl+C` in the terminal where it's running.

## Testing the Application

The application includes a test script that verifies all API endpoints:

```bash
python test_api.py
```

This script will test user registration, getting online users, creating group chats, sending messages, and retrieving chat messages.