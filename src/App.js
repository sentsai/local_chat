import React, { useState, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate } from 'react-router-dom';
import {
  Box,
  TextField,
  Button,
  Typography,
  Paper,
  AppBar,
  Toolbar,
  List,
  ListItem,
  ListItemText,
  ListItemButton,
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
  Checkbox,
  Chip,
  Fab,
  Tooltip,
  Snackbar,
  Alert,
  IconButton,
  Popover,
  Badge
} from '@mui/material';
import { io } from 'socket.io-client';
import axios from 'axios';
import ChatIcon from '@mui/icons-material/Chat';
import GroupAddIcon from '@mui/icons-material/GroupAdd';
import ExitIcon from '@mui/icons-material/ExitToApp';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import PersonIcon from '@mui/icons-material/Person';
import './App.css';

// Environment variable for API URL
const API_URL = process.env.REACT_APP_API_URL || 'http://10.144.60.204:5000';
const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://10.144.60.204:5000';

function LoginPage({ onLogin }) {
  const [alias, setAlias] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!alias.trim()) {
      setError('Alias is required');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await axios.post(`${API_URL}/api/users`, { alias: alias.trim() });
      const userData = {
        id: response.data.id,
        alias: response.data.alias
      };
      onLogin(userData);

      // Navigate to chat page
      navigate('/chat');
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Box className="loading">
        <Typography variant="h4">Loading...</Typography>
      </Box>
    );
  }

  return (
    <Box className="App" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: 'linear-gradient(135deg, #eee8d5 0%, #fdf6e3 100%)' }}>
      <Paper style={{ padding: '2.5rem', maxWidth: '25rem', width: '100%', textAlign: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.1)', backgroundColor: '#ffffff' }}>
        <Typography variant="h3" gutterBottom style={{ color: '#073642', marginBottom: '1.25rem', fontWeight: 'bold' }}>
          Local Chat
        </Typography>
        <Typography variant="h6" style={{ color: '#93a1a1', marginBottom: '1.875rem' }}>
          Join the conversation
        </Typography>

        <form onSubmit={handleRegister}>
          <TextField
            fullWidth
            label="Enter your alias"
            variant="outlined"
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            error={!!error}
            helperText={error}
            style={{ marginBottom: '1.25rem' }}
            InputProps={{
              style: { fontSize: '1.1rem' }
            }}
          />
          <Button
            type="submit"
            variant="contained"
            fullWidth
            size="large"
            style={{
              background: 'linear-gradient(45deg, #268bd2, #2aa198)',
              color: 'white',
              fontSize: '1.1rem',
              padding: '0.75rem',
              fontWeight: 'bold'
            }}
          >
            Join Chat
          </Button>
        </form>
      </Paper>
    </Box>
  );
}

function ChatApp({ user, onLogout, showSnackbar }) {
  const [socket, setSocket] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [chats, setChats] = useState([]);
  const [currentChat, setCurrentChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [showChatDetailsModal, setShowChatDetailsModal] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [profileAnchorEl, setProfileAnchorEl] = useState(null);
  const [unreadMessages, setUnreadMessages] = useState({});
  const messagesEndRef = useRef(null);

  // Load chats when user logs in
  useEffect(() => {
    if (user) {
      const fetchChats = async () => {
        try {
          const response = await axios.get(`${API_URL}/api/chats?userId=${user.id}`);
          setChats(response.data);
        } catch (err) {
          console.error('Error fetching chats:', err);
          showSnackbar('Error fetching chats', 'error');
        }
      };
      fetchChats();
    }
  }, [user, showSnackbar]);

  // Refs to access latest state in socket callbacks without reconnecting
  const currentChatRef = useRef(currentChat);
  const chatsRef = useRef(chats);
  const userRef = useRef(user);

  // Update refs when state changes
  useEffect(() => {
    currentChatRef.current = currentChat;
  }, [currentChat]);

  useEffect(() => {
    chatsRef.current = chats;
  }, [chats]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const navigate = useNavigate();

  // Initialize socket connection
  useEffect(() => {
    if (user) {
      const newSocket = io(SOCKET_URL);
      setSocket(newSocket);

      newSocket.on('connect', () => {
        // Use userRef or current user from closure (since we recreate on user change anyway)
        newSocket.emit('register_user', { user_id: user.id, alias: user.alias });
      });

      newSocket.on('online_users', (users) => {
        setOnlineUsers(users);
      });

      newSocket.on('new_message', (message) => {
        const currentChat = currentChatRef.current;
        const chats = chatsRef.current;

        if (currentChat && message.chatId === currentChat.id) {
          setMessages(prev => [...prev, message]);
        } else {
          // This is a message in a different chat - mark it as unread
          setUnreadMessages(prev => ({
            ...prev,
            [message.chatId]: (prev[message.chatId] || 0) + 1
          }));

          // If this is a new private chat, add it to the chats list
          if (message.chatId && !chats.some(chat => chat.id === message.chatId)) {
            // Fetch the chat details to add it to the list
            fetchChatDetails(message.chatId);

            // Also ensure the chat appears in the chats list if not already present
            setChats(prev => {
              const chatExists = prev.some(c => c.id === message.chatId);
              if (!chatExists) {
                // Temporarily add the chat with minimal info until we fetch full details
                return [...prev, { id: message.chatId, name: 'New Message', type: 'private' }];
              }
              return prev;
            });
          }
        }
      });

      newSocket.on('new_chat', (chat) => {
        setChats(prev => {
          // Avoid duplicates
          if (!prev.some(c => c.id === chat.id)) {
            return [...prev, chat];
          }
          return prev;
        });
      });

      // Handle when user is added to a chat (e.g. group chat invite)
      newSocket.on('chat_added', (data) => {
        fetchChatDetails(data.chatId);
      });

      // Handle when a new group chat is created (that we are part of)
      newSocket.on('chat_created', (chat) => {
        setChats(prev => {
          if (!prev.some(c => c.id === chat.id)) {
            // Check if we are currently in this chat (shouldn't happen on creation usually, but good safety)
            if (currentChatRef.current && currentChatRef.current.id === chat.id) {
              return prev;
            }
            return [...prev, chat];
          }
          return prev;
        });
      });

      newSocket.on('disconnect', () => {
        console.log('Socket disconnected');
      });

      return () => {
        newSocket.close();
      };
    }
  }, [user]); // Only reconnect when user changes

  // Scroll to bottom of messages
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleLogout = async () => {
    if (socket) {
      socket.emit('user_disconnect', { user_id: user.id });
    }
    onLogout();
    navigate('/');
  };

  const fetchChatDetails = async (chatId) => {
    try {
      const response = await axios.get(`${API_URL}/api/chats/info/${chatId}`);
      const chat = response.data.chat;
      setChats(prev => {
        // Avoid duplicates
        if (!prev.some(c => c.id === chat.id)) {
          return [...prev, chat];
        }
        return prev;
      });
    } catch (err) {
      console.error('Error fetching chat details:', err);
    }
  };

  const loadChat = async (chat) => {
    setCurrentChat(chat);
    // Clear unread messages for this chat
    setUnreadMessages(prev => ({
      ...prev,
      [chat.id]: 0
    }));

    // Join the chat room for real-time messaging
    if (socket) {
      socket.emit('join_chat', { chatId: chat.id });
    }

    try {
      const response = await axios.get(`${API_URL}/api/chats/messages/${chat.id}`);
      setMessages(response.data);
    } catch (err) {
      console.error('Error loading chat:', err);
      showSnackbar('Error loading chat', 'error');
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !currentChat) return;

    const messageData = {
      chatId: currentChat.id,
      userId: user.id,
      content: newMessage.trim()
    };

    try {
      // Send to server
      await axios.post(`${API_URL}/api/chats/messages`, messageData);
      setNewMessage('');
    } catch (err) {
      console.error('Error sending message:', err);
      showSnackbar('Error sending message', 'error');
    }
  };

  const createPrivateChat = async (targetUserId) => {
    try {
      // Check if a private chat already exists between these users
      const response = await axios.get(`${API_URL}/private-chat/${user.id}/${targetUserId}`);
      if (response.data.chat) {
        // Chat already exists, load it
        loadChat(response.data.chat);
        setShowCreateGroupModal(false);
        return;
      }

      // Create new private chat
      const newChatResponse = await axios.post(`${API_URL}/chats`, {
        name: 'Private Chat',
        type: 'private',
        members: [user.id, targetUserId]
      });

      const newChat = newChatResponse.data.chat;
      setChats(prev => [...prev, newChat]);
      loadChat(newChat);
      setShowCreateGroupModal(false);
      showSnackbar('Private chat created successfully!', 'success');
    } catch (err) {
      console.error('Error creating private chat:', err);
      showSnackbar('Error creating private chat', 'error');
    }
  };

  const createGroupChat = async () => {
    if (!groupName.trim()) {
      showSnackbar('Please enter a group name', 'warning');
      return;
    }

    try {
      const userIds = [user.id, ...selectedUsers]; // Include current user
      const response = await axios.post(`${API_URL}/api/chats/group`, {
        name: groupName.trim(),
        userIds: userIds
      });

      const newChat = response.data;
      setChats(prev => [...prev, newChat]);
      loadChat(newChat);
      setShowCreateGroupModal(false);
      setGroupName('');
      setSelectedUsers([]);
      showSnackbar('Group chat created successfully!', 'success');
    } catch (err) {
      console.error('Error creating group chat:', err);
      showSnackbar('Error creating group chat', 'error');
    }
  };

  const toggleUserSelection = (userId) => {
    setSelectedUsers(prev => {
      if (prev.includes(userId)) {
        return prev.filter(id => id !== userId);
      } else {
        return [...prev, userId];
      }
    });
  };

  const handleProfileClick = (event) => {
    setProfileAnchorEl(event.currentTarget);
  };

  const handleProfileClose = () => {
    setProfileAnchorEl(null);
  };

  const handleBackClick = () => {
    if (currentChat) {
      // We don't need to leave the chat room anymore since we want to receive notifications
      // But we can if we want to reduce traffic. However, for the notifications to work as requested
      // (Issue 1), we should stay joined. The backend now auto-joins all chats anyway.
      // So we just update local state.

      setCurrentChat(null);
      setMessages([]);
    } else {
      // If we're on the chat page, go back to the previous page (which should be the login page)
      if (window.location.pathname === '/chat') {
        navigate('/');
      } else {
        navigate(-1);
      }
    }
  };

  const openProfilePopup = Boolean(profileAnchorEl);

  return (
    <Box style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <AppBar position="sticky" style={{ background: '#eee8d5', color: '#073642', boxShadow: 'none', borderBottom: '1px solid #93a1a1', zIndex: 1201 }}>
        <Toolbar>
          <IconButton
            edge="start"
            color="inherit"
            onClick={handleBackClick}
            style={{ marginRight: '1rem' }}
          >
            <ArrowBackIcon />
          </IconButton>

          <Typography variant="h6" style={{ flexGrow: 1 }}>
            {currentChat ? currentChat.name : 'Local Chat'} - {user.alias}
          </Typography>

          <IconButton
            color="inherit"
            onClick={handleProfileClick}
            style={{ marginRight: '1rem' }}
          >
            <PersonIcon />
          </IconButton>

          <Button
            variant="contained"
            startIcon={<ExitIcon />}
            onClick={handleLogout}
            style={{ background: '#dc322f', color: '#fdf6e3' }}
          >
            Logout
          </Button>
        </Toolbar>
      </AppBar>

      {/* Profile Popup */}
      <Popover
        open={openProfilePopup}
        anchorEl={profileAnchorEl}
        onClose={handleProfileClose}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right',
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
      >
        <Box style={{ padding: '1rem', minWidth: '200px' }}>
          <Typography variant="h6" gutterBottom>
            Profile
          </Typography>
          <Typography variant="body1">
            Username: {user.alias}
          </Typography>
          <Typography variant="body2" color="textSecondary">
            User ID: {user.id}
          </Typography>
        </Box>
      </Popover>

      <Box style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left Sidebar: Your Chats */}
        <Box style={{
          width: '320px',
          borderRight: '1px solid #d3d7cf',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#eee8d5'
        }}>
          <Box style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #93a1a1', background: '#eee8d5' }}>
            <Typography variant="h6" style={{ color: '#073642', fontWeight: 'bold', fontSize: '1.1rem' }}>
              Your Chats
            </Typography>
            <Tooltip title="Create Group Chat">
              <Fab
                size="small"
                color="primary"
                onClick={() => setShowCreateGroupModal(true)}
                style={{ background: '#268bd2', color: 'white', width: '36px', height: '36px', minHeight: '36px', boxShadow: 'none' }}
              >
                <GroupAddIcon fontSize="small" />
              </Fab>
            </Tooltip>
          </Box>

          <List style={{ flex: 1, overflowY: 'auto', padding: '0.75rem' }}>
            {chats.length === 0 && (
              <Box style={{ padding: '2rem', textAlign: 'center', opacity: 0.6 }}>
                <Typography variant="body2">No chats yet.</Typography>
                <Typography variant="caption">Start a conversation from the Online Users list.</Typography>
              </Box>
            )}
            {chats.map((chat) => {
              const unreadCount = unreadMessages[chat.id] || 0;
              const isSelected = currentChat && currentChat.id === chat.id;
              return (
                <ListItemButton
                  key={chat.id}
                  onClick={() => loadChat(chat)}
                  selected={isSelected}
                  style={{
                    borderRadius: '10px',
                    marginBottom: '0.5rem',
                    background: isSelected ? '#fdf6e3' : 'transparent',
                    border: isSelected ? '1px solid #268bd2' : '1px solid transparent',
                    boxShadow: isSelected ? '0 2px 5px rgba(0,0,0,0.05)' : 'none',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <ListItemText
                    primary={
                      <Box style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: isSelected || unreadCount > 0 ? '600' : '500', color: '#2c3e50' }}>
                          {chat.name}
                        </span>
                        {unreadCount > 0 && (
                          <Badge
                            badgeContent={unreadCount}
                            color="error"
                            sx={{
                              '& .MuiBadge-badge': {
                                backgroundColor: '#e74c3c',
                                color: 'white',
                                fontSize: '0.7rem',
                                fontWeight: 'bold'
                              }
                            }}
                          />
                        )}
                      </Box>
                    }
                    secondary={
                      chat.type === 'group' && chat.members && (
                        <Typography variant="caption" color="textSecondary" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '2px' }}>
                          {chat.members.length} members
                        </Typography>
                      )
                    }
                  />
                </ListItemButton>
              );
            })}
          </List>
        </Box>

        {/* Right Main Content */}
        <Box style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: '#fdf6e3' }}>
          {currentChat ? (
            // Chat Interface
            <Box style={{ display: 'flex', flexDirection: 'column', flex: 1, height: '100%' }}>
              <Box style={{
                padding: '0.75rem 1.5rem',
                borderBottom: '1px solid #93a1a1',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: '#eee8d5',
                height: '64px'
              }}>
                <Box>
                  <Typography variant="h6" style={{ color: '#2c3e50', fontSize: '1.1rem', fontWeight: '600' }}>{currentChat.name}</Typography>
                  <Typography variant="caption" style={{ color: '#95a5a6' }}>
                    {currentChat.type === 'private' ? 'Private Conversation' : 'Group Chat'}
                  </Typography>
                </Box>
                <Button
                  size="small"
                  onClick={() => setShowChatDetailsModal(true)}
                  variant="outlined"
                  style={{ borderRadius: '20px', textTransform: 'none', borderColor: '#dfe6e9', color: '#7f8c8d' }}
                >
                  Chat Details
                </Button>
              </Box>

              <Box style={{ flex: 1, padding: '1.5rem', overflowY: 'auto', background: '#eee8d5' }}>
                <List>
                  {messages.map((message) => (
                    <ListItem key={message.id} style={{
                      display: 'flex',
                      justifyContent: message.userId === user.id ? 'flex-end' : 'flex-start',
                      padding: '0.25rem 0'
                    }}>
                      <Box style={{
                        maxWidth: '70%',
                        padding: '0.75rem 1rem',
                        borderRadius: '18px',
                        borderTopRightRadius: message.userId === user.id ? '4px' : '18px',
                        borderTopLeftRadius: message.userId === user.id ? '18px' : '4px',
                        background: message.userId === user.id ? 'linear-gradient(135deg, #268bd2, #2aa198)' : '#fdf6e3',
                        color: message.userId === user.id ? '#fdf6e3' : '#073642',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.1)'
                      }}>
                        {message.type !== 'private' && message.userId !== user.id && (
                          <Typography variant="caption" style={{
                            display: 'block',
                            marginBottom: '0.25rem',
                            fontWeight: '600',
                            fontSize: '0.75rem',
                            color: '#b58900'
                          }}>
                            {message.senderAlias || 'Unknown'}
                          </Typography>
                        )}

                        <Typography variant="body1" style={{ wordBreak: 'break-word', fontSize: '0.95rem', lineHeight: '1.4' }}>
                          {message.content}
                        </Typography>
                        <Typography variant="caption" style={{
                          display: 'block',
                          marginTop: '0.25rem',
                          opacity: 0.7,
                          textAlign: 'right',
                          fontSize: '0.7rem',
                          color: message.userId === user.id ? 'rgba(255,255,255,0.8)' : '#bdc3c7'
                        }}>
                          {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </Typography>
                      </Box>
                    </ListItem>
                  ))}
                  <div ref={messagesEndRef} />
                </List>
              </Box>

              <Box style={{ padding: '1rem', background: '#eee8d5', borderTop: '1px solid #93a1a1' }}>
                <form onSubmit={sendMessage} style={{ display: 'flex', gap: '0.8rem', alignItems: 'center' }}>
                  <TextField
                    fullWidth
                    variant="outlined"
                    placeholder="Type a message..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    size="small"
                    style={{
                      flex: 1,
                      backgroundColor: '#fdf6e3',
                      borderRadius: '4px',
                      color: '#073642'
                    }}
                    InputProps={{
                      style: { color: '#073642' }
                    }}
                  />
                  <Button type="submit" variant="contained" style={{ background: '#268bd2', color: '#fdf6e3', height: '40px', boxShadow: 'none' }}>
                    Send
                  </Button>
                </form>
              </Box>
            </Box>
          ) : (
            // Online Users Dashboard (Right side when no chat selected)
            <Box style={{ padding: '2.5rem', height: '100%', overflowY: 'auto', background: '#fdf6e3' }}>
              <Box style={{ marginBottom: '2.5rem' }}>
                <Typography variant="h4" gutterBottom style={{ color: '#073642', fontWeight: '800' }}>
                  Welcome back, {user.alias}!
                </Typography>
                <Typography variant="body1" color="textSecondary" style={{ fontSize: '1.1rem', color: '#586e75' }}>
                  Select a conversation from the sidebar or start a new chat with an online user below.
                </Typography>
              </Box>

              <Typography variant="h6" gutterBottom style={{ color: '#073642', fontWeight: '700', marginBottom: '1.5rem', display: 'flex', alignItems: 'center' }}>
                <span style={{ width: '8px', height: '8px', background: '#859900', borderRadius: '50%', marginRight: '10px' }}></span>
                Online Users
              </Typography>

              <Box style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '1.25rem' }}>
                {onlineUsers
                  .filter(u => u.id !== user.id) // Don't show current user
                  .map((onlineUser) => (
                    <Paper key={onlineUser.id} style={{
                      padding: '1.25rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderRadius: '12px',
                      transition: 'all 0.2s ease',
                      cursor: 'pointer',
                      border: '1px solid #eee8d5',
                      backgroundColor: '#ffffff',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
                    }}
                      onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 16px rgba(0,0,0,0.08)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.03)'; }}
                    >
                      <Box style={{ display: 'flex', alignItems: 'center' }}>
                        <Avatar style={{
                          backgroundColor: '#268bd2',
                          marginRight: '1rem',
                          width: '3.5rem',
                          height: '3.5rem',
                          fontSize: '1.25rem',
                          fontWeight: 'bold'
                        }}>
                          {onlineUser.alias.charAt(0).toUpperCase()}
                        </Avatar>
                        <Box>
                          <Typography variant="subtitle1" style={{ fontWeight: '700', color: '#073642' }}>{onlineUser.alias}</Typography>
                          <Typography variant="caption" style={{ color: '#859900', fontWeight: '500' }}>Active Now</Typography>
                        </Box>
                      </Box>
                      <IconButton
                        size="small"
                        onClick={() => createPrivateChat(onlineUser.id)}
                        style={{ color: '#268bd2', background: '#e0f2f1' }}
                      >
                        <ChatIcon fontSize="small" />
                      </IconButton>
                    </Paper>
                  ))}
                {onlineUsers.filter(u => u.id !== user.id).length === 0 && (
                  <Box style={{ gridColumn: '1 / -1', padding: '2rem', textAlign: 'center', background: '#eee8d5', borderRadius: '12px' }}>
                    <Typography variant="body1" color="textSecondary" style={{ color: '#586e75' }}>No other users online right now.</Typography>
                    <Typography variant="caption" color="textSecondary" style={{ color: '#93a1a1' }}>Invite your friends to join!</Typography>
                  </Box>

                )}
              </Box>
            </Box>
          )}
        </Box>
      </Box>

      {/* Create Group Modal */}
      <Dialog
        open={showCreateGroupModal}
        onClose={() => setShowCreateGroupModal(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Create Group Chat</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Group Name"
            fullWidth
            variant="outlined"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
          />
          <Typography variant="subtitle1" style={{ marginTop: '1rem' }}>
            Select Users
          </Typography>
          <Box style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #eee', padding: '10px', borderRadius: '4px', marginTop: '10px' }}>
            {onlineUsers
              .filter(u => u.id !== user.id) // Don't show current user as selectable
              .map((onlineUser) => (
                <FormControlLabel
                  key={onlineUser.id}
                  control={
                    <Checkbox
                      checked={selectedUsers.includes(onlineUser.id)}
                      onChange={() => toggleUserSelection(onlineUser.id)}
                    />
                  }
                  label={onlineUser.alias}
                />
              ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowCreateGroupModal(false)}>Cancel</Button>
          <Button onClick={createGroupChat} variant="contained" color="primary">
            Create
          </Button>
        </DialogActions>
      </Dialog>

      {/* Chat Details Modal */}
      <Dialog
        open={showChatDetailsModal}
        onClose={() => setShowChatDetailsModal(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Chat Details</DialogTitle>
        <DialogContent>
          {currentChat && (
            <Box>
              <Typography variant="h6" gutterBottom>
                {currentChat.name}
              </Typography>
              <Typography variant="body2" color="textSecondary" gutterBottom>
                Chat Type: {currentChat.type === 'private' ? 'Private Chat' : 'Group Chat'}
              </Typography>

              <Typography variant="subtitle1" style={{ marginTop: '1rem' }}>
                Members ({currentChat.members ? currentChat.members.length : 0})
              </Typography>

              {currentChat.members && currentChat.members.length > 0 ? (
                <Box style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #eee', padding: '10px', borderRadius: '4px', marginTop: '10px' }}>
                  {currentChat.members.map((memberId) => {
                    const member = onlineUsers.find(u => u.id === memberId);
                    return member ? (
                      <Chip
                        key={memberId}
                        label={member.alias}
                        variant="outlined"
                        style={{ margin: '2px' }}
                        color={memberId === user.id ? "primary" : "default"}
                      />
                    ) : (
                      <Chip
                        key={memberId}
                        label={`User ${memberId}`}
                        variant="outlined"
                        style={{ margin: '2px' }}
                        color="default"
                      />
                    );
                  })}
                </Box>
              ) : (
                <Typography variant="body2" color="textSecondary" style={{ marginTop: '10px' }}>
                  No members found
                </Typography>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowChatDetailsModal(false)}>Close</Button>
          <Button
            variant="contained"
            color="primary"
            onClick={() => {
              setShowChatDetailsModal(false);
              // Navigate to the chat
            }}
          >
            Open Chat
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function App() {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = sessionStorage.getItem('chat_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch (e) {
      console.error('Failed to parse user from local storage', e);
      return null;
    }
  });
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });

  const showSnackbar = (message, severity = 'info') => {
    setSnackbar({ open: true, message, severity });
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  const handleLogin = (userData) => {
    sessionStorage.setItem('chat_user', JSON.stringify(userData));
    setUser(userData);
  };

  const handleLogout = () => {
    sessionStorage.removeItem('chat_user');
    setUser(null);
  };

  return (
    <Router>
      <Routes>
        <Route
          path="/"
          element={<LoginPage onLogin={handleLogin} />}
        />
        <Route
          path="/chat"
          element={
            user ? (
              <ChatApp
                user={user}
                onLogout={handleLogout}
                showSnackbar={showSnackbar}
              />
            ) : (
              <Box style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', flexDirection: 'column', gap: '1rem' }}>
                <Typography variant="h5">Please log in first</Typography>
                <Button
                  variant="contained"
                  color="primary"
                  onClick={() => window.location.href = '/'}
                  style={{ background: '#3498db' }}
                >
                  Go to Login Page
                </Button>
              </Box>
            )
          }
        />
      </Routes>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Router>
  );
}

export default App;