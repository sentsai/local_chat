import os
import sqlite3
from flask import Flask, request, jsonify
from flask_socketio import SocketIO, emit, join_room, leave_room
from flask_cors import CORS

app = Flask(__name__)
app.config.from_object('config.Config')

# Enable CORS for all routes
CORS(app)

# Initialize SocketIO with threading async mode
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

# Track online users
online_users = {}

# Database setup
DATABASE = app.config['DATABASE_PATH']

def init_db():
    """Initialize the database with required tables."""
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    
    # Create users table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            alias TEXT UNIQUE NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Create chats table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS chats (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            type TEXT NOT NULL CHECK(type IN ('private', 'group')),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Create chat_members table (for group chats and linking private chats)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS chat_members (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            chat_id INTEGER,
            user_id TEXT,
            joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (chat_id) REFERENCES chats (id),
            FOREIGN KEY (user_id) REFERENCES users (id),
            UNIQUE(chat_id, user_id)
        )
    ''')
    
    # Create messages table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            chat_id INTEGER,
            user_id TEXT,
            content TEXT NOT NULL,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (chat_id) REFERENCES chats (id),
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    
    # Check if we need to migrate existing data from old schema
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='users'")
    if cursor.fetchone():
        # Check if old users table exists with integer IDs
        cursor.execute("PRAGMA table_info(users)")
        columns = cursor.fetchall()
        has_old_schema = any(col[1] == 'id' and col[2] == 'INTEGER' for col in columns)
        
        if has_old_schema:
            # Migrate existing data to new format
            migrate_old_data(conn, cursor)
    
    conn.commit()
    conn.close()

def migrate_old_data(conn, cursor):
    """Migrate existing data from old integer ID format to new lc+5-digit format."""
    print("Migrating existing data to new user ID format...")
    
    # Get all existing users with integer IDs
    cursor.execute('SELECT id, alias FROM users ORDER BY id')
    old_users = cursor.fetchall()
    
    # Create a mapping from old integer IDs to new lc+5-digit IDs
    id_mapping = {}
    for i, (old_id, alias) in enumerate(old_users, 1):
        new_id = f"lc{i:05d}"
        id_mapping[old_id] = new_id
    
    # Create a temporary table for new users
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users_new (
            id TEXT PRIMARY KEY,
            alias TEXT UNIQUE NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Insert users with new IDs
    for old_id, alias in old_users:
        new_id = id_mapping[old_id]
        cursor.execute('INSERT INTO users_new (id, alias) VALUES (?, ?)', (new_id, alias))
    
    # Update chat_members table
    cursor.execute('SELECT id, chat_id, user_id FROM chat_members')
    chat_members = cursor.fetchall()
    
    cursor.execute('DROP TABLE IF EXISTS chat_members_old')
    cursor.execute('ALTER TABLE chat_members RENAME TO chat_members_old')
    cursor.execute('''
        CREATE TABLE chat_members (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            chat_id INTEGER,
            user_id TEXT,
            joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (chat_id) REFERENCES chats (id),
            FOREIGN KEY (user_id) REFERENCES users_new (id),
            UNIQUE(chat_id, user_id)
        )
    ''')
    
    for member_id, chat_id, old_user_id in chat_members:
        new_user_id = id_mapping.get(old_user_id, old_user_id)
        cursor.execute('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)', (chat_id, new_user_id))
    
    # Update messages table
    cursor.execute('SELECT id, chat_id, user_id, content, timestamp FROM messages')
    messages = cursor.fetchall()
    
    cursor.execute('DROP TABLE IF EXISTS messages_old')
    cursor.execute('ALTER TABLE messages RENAME TO messages_old')
    cursor.execute('''
        CREATE TABLE messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            chat_id INTEGER,
            user_id TEXT,
            content TEXT NOT NULL,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (chat_id) REFERENCES chats (id),
            FOREIGN KEY (user_id) REFERENCES users_new (id)
        )
    ''')
    
    for msg_id, chat_id, old_user_id, content, timestamp in messages:
        new_user_id = id_mapping.get(old_user_id, old_user_id)
        cursor.execute('INSERT INTO messages (id, chat_id, user_id, content, timestamp) VALUES (?, ?, ?, ?, ?)', 
                      (msg_id, chat_id, new_user_id, content, timestamp))
    
    # Replace the old users table with the new one
    cursor.execute('DROP TABLE IF EXISTS users_old')
    cursor.execute('ALTER TABLE users RENAME TO users_old')
    cursor.execute('ALTER TABLE users_new RENAME TO users')
    
    print(f"Migration completed. {len(id_mapping)} users migrated to new format.")

# API Endpoints
@app.route('/api/users', methods=['GET'])
def get_online_users():
    """Get list of online users."""
    # In a real implementation, you would track online users
    # For now, return all users in the database
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    cursor.execute('SELECT id, alias FROM users')
    users = [{'id': row[0], 'alias': row[1]} for row in cursor.fetchall()]
    conn.close()
    return jsonify(users)

@app.route('/api/users', methods=['POST'])
def register_or_login_user():
    """Register a new user or login with existing alias."""
    data = request.json
    alias = data.get('alias')
    
    if not alias:
        return jsonify({'error': 'Alias is required'}), 400
    
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    
    # Check if user already exists
    cursor.execute('SELECT id FROM users WHERE alias = ?', (alias,))
    existing_user = cursor.fetchone()
    
    if existing_user:
        # User exists, return their information
        user_id = existing_user[0]
        conn.close()
        return jsonify({'id': user_id, 'alias': alias}), 200
    
    # User doesn't exist, create new user with lc+5-digit format
    try:
        # Get the next available user number
        cursor.execute('SELECT MAX(CAST(SUBSTR(id, 4) AS INTEGER)) FROM users WHERE id LIKE "lc%"')
        max_number = cursor.fetchone()[0]
        
        if max_number is None:
            next_number = 1  # Start from 00001
        else:
            next_number = max_number + 1
        
        # Check if we've exceeded the maximum user count
        if next_number > 99999:
            conn.close()
            return jsonify({'error': 'Maximum user limit reached (99999 users)'}), 400
        
        # Format the user ID as lc+5-digit number
        user_id = f"lc{next_number:05d}"
        
        # Insert the new user with the formatted ID
        cursor.execute('INSERT INTO users (id, alias) VALUES (?, ?)', (user_id, alias))
        conn.commit()
        
        # Emit to all clients that a new user has joined
        socketio.emit('user_joined', {'id': user_id, 'alias': alias})
        
        return jsonify({'id': user_id, 'alias': alias}), 201
    except sqlite3.IntegrityError:
        return jsonify({'error': 'Alias already exists'}), 409
    finally:
        conn.close()

@app.route('/api/chats', methods=['GET'])
def get_chats():
    """Get list of available chats for the current user."""
    user_id = request.args.get('userId')
    if not user_id:
        return jsonify({'error': 'User ID is required'}), 400
    
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    
    # Get all chats that the user is a member of
    cursor.execute('''
        SELECT DISTINCT c.id, c.name, c.type
        FROM chats c
        JOIN chat_members cm ON c.id = cm.chat_id
        WHERE cm.user_id = ?
    ''', (user_id,))
    
    chats = []
    for row in cursor.fetchall():
        chat = {
            'id': row[0],
            'name': row[1],
            'type': row[2]
        }
        
        # Get members of the chat
        cursor.execute('''
            SELECT u.id, u.alias
            FROM users u
            JOIN chat_members cm ON u.id = cm.user_id
            WHERE cm.chat_id = ?
        ''', (row[0],))
        
        chat['members'] = [{'id': m[0], 'alias': m[1]} for m in cursor.fetchall()]
        chats.append(chat)
    
    conn.close()
    return jsonify(chats)

@app.route('/api/chats/group', methods=['POST'])
def create_group_chat():
    """Create a new group chat."""
    data = request.json
    name = data.get('name')
    user_ids = data.get('userIds', [])  # List of user IDs to include in the group
    
    if not name:
        return jsonify({'error': 'Chat name is required'}), 400
    
    if not user_ids:
        return jsonify({'error': 'At least one user must be in the group'}), 400
    
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    
    try:
        # Create the chat
        cursor.execute('INSERT INTO chats (name, type) VALUES (?, ?)', (name, 'group'))
        chat_id = cursor.lastrowid
        
        # Add all specified users to the chat
        for user_id in user_ids:
            cursor.execute('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)', (chat_id, user_id))
        
        conn.commit()
        
        # Emit to all involved users that a new group chat was created
        for user_id in user_ids:
            socketio.emit('chat_created', {'chatId': chat_id, 'name': name, 'type': 'group'}, room=f'user_{user_id}')
        
        return jsonify({'id': chat_id, 'name': name, 'type': 'group'}), 201
    finally:
        conn.close()

@app.route('/api/chats/messages', methods=['POST'])
def send_message():
    """Send a message to a chat."""
    data = request.json
    chat_id = data.get('chatId')
    user_id = data.get('userId')
    content = data.get('content')
    
    if not all([chat_id, user_id, content]):
        return jsonify({'error': 'Chat ID, user ID, and content are required'}), 400
    
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    
    try:
        # Insert the message
        cursor.execute('''
            INSERT INTO messages (chat_id, user_id, content)
            VALUES (?, ?, ?)
        ''', (chat_id, user_id, content))
        
        message_id = cursor.lastrowid
        timestamp = cursor.execute('SELECT timestamp FROM messages WHERE id = ?', (message_id,)).fetchone()[0]
        
        conn.commit()
        
        # Get sender's alias
        cursor.execute('SELECT alias FROM users WHERE id = ?', (user_id,))
        sender_alias = cursor.fetchone()[0]
        
        # Emit the message to all users in the chat
        message_data = {
            'id': message_id,
            'chatId': chat_id,
            'userId': user_id,
            'senderAlias': sender_alias,
            'content': content,
            'timestamp': timestamp
        }
        
        socketio.emit('new_message', message_data, room=f'chat_{chat_id}')
        
        return jsonify(message_data), 201
    finally:
        conn.close()

@app.route('/api/chats/messages/<int:chat_id>', methods=['GET'])
def get_chat_messages(chat_id):
    """Get chat history for a specific chat."""
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    
    cursor.execute('''
        SELECT m.id, m.user_id, u.alias, m.content, m.timestamp
        FROM messages m
        JOIN users u ON m.user_id = u.id
        WHERE m.chat_id = ?
        ORDER BY m.timestamp ASC
    ''', (chat_id,))
    
    messages = []
    for row in cursor.fetchall():
        messages.append({
            'id': row[0],
            'userId': row[1],
            'senderAlias': row[2],
            'content': row[3],
            'timestamp': row[4]
        })
    
    conn.close()
    return jsonify(messages)

@app.route('/chats/<int:chat_id>/messages', methods=['GET'])
def get_chat_messages_legacy(chat_id):
    """Legacy endpoint for getting chat messages."""
    return get_chat_messages(chat_id)

@app.route('/private-chat/<string:user_id>/<string:target_user_id>', methods=['GET'])
def get_or_create_private_chat(user_id, target_user_id):
    """Get or create a private chat between two users."""
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    
    # Check if a private chat already exists between these users
    cursor.execute('''
        SELECT c.id, c.name, c.type
        FROM chats c
        JOIN chat_members cm1 ON c.id = cm1.chat_id
        JOIN chat_members cm2 ON c.id = cm2.chat_id
        WHERE c.type = 'private'
        AND cm1.user_id = ?
        AND cm2.user_id = ?
    ''', (user_id, target_user_id))
    
    existing_chat = cursor.fetchone()
    
    if existing_chat:
        # Chat exists, return it
        chat = {
            'id': existing_chat[0],
            'name': existing_chat[1],
            'type': existing_chat[2]
        }
        
        # Get members
        cursor.execute('''
            SELECT u.id, u.alias
            FROM users u
            JOIN chat_members cm ON u.id = cm.user_id
            WHERE cm.chat_id = ?
        ''', (chat['id'],))
        
        chat['members'] = [{'id': m[0], 'alias': m[1]} for m in cursor.fetchall()]
        conn.close()
        return jsonify({'chat': chat})
    
    # Chat doesn't exist, create a new one
    try:
        # Create the chat
        cursor.execute('INSERT INTO chats (name, type) VALUES (?, ?)', ('Private Chat', 'private'))
        chat_id = cursor.lastrowid
        
        # Add both users to the chat
        cursor.execute('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)', (chat_id, user_id))
        cursor.execute('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)', (chat_id, target_user_id))
        
        conn.commit()
        
        # Get user aliases for the chat name
        cursor.execute('SELECT alias FROM users WHERE id IN (?, ?)', (user_id, target_user_id))
        aliases = [row[0] for row in cursor.fetchall()]
        chat_name = f"Private Chat: {aliases[0]} & {aliases[1]}"
        
        # Update chat name
        cursor.execute('UPDATE chats SET name = ? WHERE id = ?', (chat_name, chat_id))
        conn.commit()
        
        chat = {
            'id': chat_id,
            'name': chat_name,
            'type': 'private',
            'members': [
                {'id': user_id, 'alias': aliases[0]},
                {'id': target_user_id, 'alias': aliases[1]}
            ]
        }
        
        # Emit to both users that a new private chat was created
        socketio.emit('chat_created', {'chatId': chat_id, 'name': chat_name, 'type': 'private'}, room=f'user_{user_id}')
        socketio.emit('chat_created', {'chatId': chat_id, 'name': chat_name, 'type': 'private'}, room=f'user_{target_user_id}')
        
        conn.close()
        return jsonify({'chat': chat})
    except Exception as e:
        conn.close()
        return jsonify({'error': str(e)}), 500

@app.route('/api/chats/invite', methods=['POST'])
def invite_to_group():
    """Invite a user to a group chat."""
    data = request.json
    chat_id = data.get('chatId')
    user_id = data.get('userId')  # The user to invite
    
    if not all([chat_id, user_id]):
        return jsonify({'error': 'Chat ID and user ID are required'}), 400
    
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    
    try:
        # Verify the chat is a group chat
        cursor.execute('SELECT type FROM chats WHERE id = ?', (chat_id,))
        chat = cursor.fetchone()
        
        if not chat or chat[0] != 'group':
            return jsonify({'error': 'Invalid group chat'}), 400
        
        # Add the user to the chat
        cursor.execute('INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)', (chat_id, user_id))
        conn.commit()
        
        # Emit to the invited user that they've been added to a chat
        socketio.emit('chat_added', {'chatId': chat_id}, room=f'user_{user_id}')
        
        return jsonify({'success': True}), 200
    except sqlite3.IntegrityError:
        return jsonify({'error': 'User already in chat'}), 409
    finally:
        conn.close()

@app.route('/api/sessions/<string:user_id>', methods=['DELETE'])
def remove_user_session(user_id):
    """Remove a user session (when they disconnect)."""
    # In this implementation, we're not actually removing the user from the database
    # since we want to preserve their account and chat history.
    # Instead, we'll just emit an event that the user has left
    socketio.emit('user_left', {'userId': user_id})
    return jsonify({'success': True}), 200

@app.route('/api/chats/info/<int:chat_id>', methods=['GET'])
def get_chat_info(chat_id):
    """Get specific chat details."""
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    
    # Get chat details
    cursor.execute('SELECT id, name, type FROM chats WHERE id = ?', (chat_id,))
    chat_row = cursor.fetchone()
    
    if not chat_row:
        return jsonify({'error': 'Chat not found'}), 404
    
    chat = {
        'id': chat_row[0],
        'name': chat_row[1],
        'type': chat_row[2]
    }
    
    # Get members of the chat
    cursor.execute('''
        SELECT u.id, u.alias
        FROM users u
        JOIN chat_members cm ON u.id = cm.user_id
        WHERE cm.chat_id = ?
    ''', (chat_id,))
    
    chat['members'] = [{'id': m[0], 'alias': m[1]} for m in cursor.fetchall()]
    
    conn.close()
    return jsonify(chat)

@app.route('/api/chats/<int:chat_id>/members/<string:user_id>', methods=['DELETE'])
def leave_chat(chat_id, user_id):
    """Remove a user from a chat (soft delete)."""
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    
    try:
        # Check if user is a member of the chat
        cursor.execute('SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ?', (chat_id, user_id))
        if not cursor.fetchone():
            conn.close()
            return jsonify({'error': 'User is not a member of this chat'}), 404
        
        # Get user alias before removing
        cursor.execute('SELECT alias FROM users WHERE id = ?', (user_id,))
        user_alias = cursor.fetchone()[0]
        
        # Remove user from chat members
        cursor.execute('DELETE FROM chat_members WHERE chat_id = ? AND user_id = ?', (chat_id, user_id))
        
        # Get remaining members count
        cursor.execute('SELECT COUNT(*) FROM chat_members WHERE chat_id = ?', (chat_id,))
        remaining_members = cursor.fetchone()[0]
        
        conn.commit()
        
        # Emit event to notify other chat members
        socketio.emit('user_left_chat', {
            'chatId': chat_id,
            'userId': user_id,
            'userAlias': user_alias,
            'remainingMembers': remaining_members
        }, room=f'chat_{chat_id}')
        
        # Also notify the user who left
        socketio.emit('chat_removed', {
            'chatId': chat_id
        }, room=f'user_{user_id}')
        
        return jsonify({
            'success': True,
            'message': f'Successfully left chat {chat_id}',
            'remainingMembers': remaining_members
        }), 200
        
    except Exception as e:
        conn.rollback()
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

# SocketIO Events
@socketio.on('connect')
def handle_connect():
    print(f'User connected: {request.sid}')
    # Join a room specific to this user
    join_room(f'user_{request.sid}')

@socketio.on('disconnect')
def handle_disconnect():
    print(f'User disconnected: {request.sid}')
    # Remove user from online users
    if request.sid in online_users:
        user_id = online_users[request.sid]['user_id']
        del online_users[request.sid]
        # Emit that the user has left
        socketio.emit('user_left', {'userId': user_id})
        # Update online users list
        emit_online_users()

@socketio.on('register_user')
def handle_register_user(data):
    user_id = data['user_id']
    alias = data['alias']
    
    # Add user to online users
    online_users[request.sid] = {
        'user_id': user_id,
        'alias': alias
    }
    
    # Emit user joined event
    socketio.emit('user_joined', {'id': user_id, 'alias': alias})
    
    # Auto-join user to all their chat rooms
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    
    # Get all chats that the user is a member of
    cursor.execute('''
        SELECT chat_id
        FROM chat_members
        WHERE user_id = ?
    ''', (user_id,))
    
    chats = cursor.fetchall()
    conn.close()
    
    for row in chats:
        chat_id = row[0]
        join_room(f'chat_{chat_id}')
        print(f'User {alias} ({user_id}) auto-joined chat room {chat_id}')
    
    # Send current online users to the newly connected user
    emit('online_users', get_online_users_list(), room=request.sid)
    
    # Update all clients with new online users list
    emit_online_users()

def emit_online_users():
    """Emit the current list of online users to all clients."""
    socketio.emit('online_users', get_online_users_list())

def get_online_users_list():
    """Get the current list of online users."""
    return [{'id': user_data['user_id'], 'alias': user_data['alias']} 
            for user_data in online_users.values()]

@socketio.on('join_chat')
def handle_join_chat(data):
    chat_id = data['chatId']
    join_room(f'chat_{chat_id}')
    print(f'User {request.sid} joined chat {chat_id}')

@socketio.on('leave_chat')
def handle_leave_chat(data):
    chat_id = data['chatId']
    leave_room(f'chat_{chat_id}')
    print(f'User {request.sid} left chat {chat_id}')

if __name__ == '__main__':
    init_db()
    # Enable debug mode to see detailed error information
    socketio.run(app, host=app.config['HOST'], port=app.config['PORT'], debug=True)