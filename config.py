import os

class Config:
    """Configuration class for the Local Chat application."""
    
    # Database configuration
    DATABASE_PATH = os.path.join(os.path.dirname(__file__), 'local_chat.db')
    
    # SocketIO configuration
    SOCKETIO_ASYNC_MODE = 'threading'  # Use threading instead of eventlet
    
    # Application configuration
    SECRET_KEY = os.environ.get('SECRET_KEY') or 'dev-secret-key-for-local-chat-app'
    DEBUG = os.environ.get('FLASK_DEBUG', False)
    
    # Server configuration
    HOST = os.environ.get('HOST', '0.0.0.0')
    PORT = int(os.environ.get('PORT', 5000))
    
    # Chat configuration
    MAX_MESSAGE_LENGTH = 1000  # Maximum length of a message
    MAX_ALIAS_LENGTH = 50      # Maximum length of user alias
    MAX_CHAT_NAME_LENGTH = 100 # Maximum length of chat name