# Local Chat Application - Product Requirements Document

## 1. Overview
The Local Chat Application is a web-based chat application designed for local network communication. It enables users to communicate in real-time through private and group chats without requiring an internet connection.

## 2. Goals
- Enable real-time messaging between users on a local network
- Provide a user-friendly interface for communication
- Support both private and group chat functionalities
- Allow users to identify themselves with aliases
- Maintain chat history for conversations

## 3. Features

### 3.1 User Management
- **User Registration**: Users can register with an alias
- **User Authentication**: Session management through sessionStorage (clears on browser close)
- **Online Users Display**: Show list of currently online users
- **User Status**: Track when users join/leave the chat

### 3.2 Chat Functionality
- **Private Chats**: One-to-one messaging between users
- **Group Chats**: Multi-user chat rooms with custom names
- **Real-time Messaging**: Instant message delivery using WebSockets
- **Message History**: Persistent storage of chat messages
- **Message Timestamps**: Display time when messages were sent
- **Message Acknowledgment**: Visual indication of sent messages

### 3.3 User Interface
- **Login Page**: Alias registration interface
- **Lobby Page**: Central hub showing online users and chats
- **Chat Page**: Individual chat interface with message display
- **Responsive Design**: Works on different screen sizes

### 3.4 Technical Features
- **Real-time Communication**: WebSocket-based messaging
- **Cross-platform Compatibility**: Works on Windows, macOS, and Linux
- **LAN-only Operation**: Designed for local network use
- **Lightweight Architecture**: Minimal resource requirements

## 4. Technical Specifications

### 4.1 Backend
- **Technology**: Python Flask with Flask-SocketIO
- **Database**: SQLite for message and user persistence
- **WebSocket**: Real-time messaging with Socket.IO
- **API Endpoints**: RESTful API for user and chat management

### 4.2 Frontend
- **Technology**: React.js with TypeScript
- **UI Framework**: Custom CSS (with potential for Material UI)
- **WebSocket Client**: Socket.IO client for real-time updates
- **Routing**: React Router for page navigation

### 4.3 Network
- **Protocol**: HTTP/HTTPS for API calls
- **WebSocket**: Real-time messaging
- **Port**: Default port 5000 for backend
- **Network**: Local Area Network (LAN) based

## 5. User Interface Requirements

### 5.1 Login Page
- Clean, minimal design
- Alias input field with validation
- Error messaging for duplicate aliases
- Join button

### 5.2 Lobby Page
- Header with user information and logout
- Online users section with user list
- Chats section showing user's conversations
- Create group chat functionality
- Start new private chat option

### 5.3 Chat Page
- Header with chat name and back button
- Message history display with timestamps
- Different styling for sent vs received messages
- Message input area with send button
- Auto-scrolling to latest message

## 6. API Requirements

### 6.1 User Endpoints
- `POST /api/users` - Register new user with alias
- `GET /api/users` - Get list of online users

### 6.2 Chat Endpoints
- `GET /api/chats` - Get user's chats
- `POST /api/chats/group` - Create new group chat
- `GET /api/chats/messages/<chatId>` - Get chat messages
- `POST /api/chats/messages` - Send new message

### 6.3 WebSocket Events
- `join_user` - Join user-specific room
- `join_chat` - Join chat-specific room
- `new_message` - Receive new message
- `user_joined` - Notify when user joins
- `user_left` - Notify when user leaves

## 7. Performance Requirements
- Messages should appear in real-time (under 1 second)
- Application should support up to 50 concurrent users
- Chat history should load within 2 seconds
- Interface should remain responsive during heavy usage

## 8. Security Requirements
- No external network access required
- User aliases only (no personal information)
- Local network isolation
- No persistent user authentication tokens

## 9. Deployment Requirements
- Backend: Python 3.7+ with Flask and dependencies
- Frontend: Node.js and npm for React development
- Database: SQLite (no separate installation required)
- Network: Local network access

## 10. Success Criteria
- Users can successfully register with aliases
- Real-time messaging works between users
- Group chat creation and participation functions
- Chat history is preserved and accessible
- Application runs smoothly on local network
- All API endpoints respond correctly
- User interface is intuitive and responsive

## 11. Iteration Log

### Iteration 1 (2025-12-25)
- **Layout Restructure**:
  - Implemented persistent "Your Chats" sidebar on the left (width: 320px).
  - Main content area dynamically switches between "Online Users" dashboard and "Chat Detail" view.
  - "Online Users" moved to main dashboard area when no chat is selected.
- **Session Management**:
  - Switched from `localStorage` to `sessionStorage`.
  - Logins now persist through page refreshes.
  - Users are automatically logged out when closing the browser tab/window.
- **UI Enhancements**:
  - Modernized visual aesthetics with cleaner chat bubbles, premium styling, and improved list item designs.
  - **Theme Update**: 
    - Applied "Antigravity Solarized Light" theme.
    - Updated specific color palettes to Solarized Light equivalents (Base3 background, Base02 text, Blue accent).