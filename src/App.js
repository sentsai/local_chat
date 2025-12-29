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
import DescriptionIcon from '@mui/icons-material/Description';
import FolderIcon from '@mui/icons-material/Folder';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import SourceIcon from '@mui/icons-material/Source';
import TerminalIcon from '@mui/icons-material/Terminal';
import './App.css';
import { apiUrl, socketUrl } from './config';

// IDE Color Helpers
const WARM_COLORS = ['#b58900', '#cb4b16', '#dc322f', '#d33682']; // Yellow, Orange, Red, Magenta
const COOL_COLORS = ['#268bd2', '#2aa198', '#6c71c4', '#859900']; // Blue, Cyan, Violet, Green
const SYNTAX_COLORS = [...WARM_COLORS, ...COOL_COLORS];

// Hash function for deterministic colors/indentation
const stringHash = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
};

const getChatIconColor = (id, type) => {
  const palette = type === 'group' ? WARM_COLORS : COOL_COLORS;
  return palette[stringHash(id.toString()) % palette.length];
};

const getUserSyntaxColor = (userId) => {
  return SYNTAX_COLORS[stringHash(userId) % SYNTAX_COLORS.length];
};

const getUserIndentation = (userId) => {
  // Indentation levels: 0 to 3
  return stringHash(userId) % 4;
};
const API_URL = apiUrl;
const SOCKET_URL = socketUrl;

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
  const [groupName, setGroupName] = useState('');
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [profileAnchorEl, setProfileAnchorEl] = useState(null);
  const [showLeaveChatConfirm, setShowLeaveChatConfirm] = useState(false);
  const [showChatDetailsModal, setShowChatDetailsModal] = useState(false);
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

      // Handle when another user leaves a chat
      newSocket.on('user_left_chat', (data) => {
        const { chatId, userId, userAlias, remainingMembers } = data;
        
        // If we're currently in this chat, show a notification
        if (currentChatRef.current && currentChatRef.current.id === chatId) {
          showSnackbar(`${userAlias} left the chat`, 'info');
        }
        
        // Update chat members if we have the chat details
        setChats(prev => prev.map(chat => {
          if (chat.id === chatId && chat.members) {
            return {
              ...chat,
              members: chat.members.filter(memberId => memberId !== userId)
            };
          }
          return chat;
        }));
      });

      // Handle when we are removed from a chat (by leaving or being removed)
      newSocket.on('chat_removed', (data) => {
        const { chatId } = data;
        
        // Remove the chat from our list
        setChats(prev => prev.filter(chat => chat.id !== chatId));
        
        // If we're currently viewing this chat, close it
        if (currentChatRef.current && currentChatRef.current.id === chatId) {
          setCurrentChat(null);
          setMessages([]);
          showSnackbar('You have been removed from this chat', 'info');
        }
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

  const handleLeaveChat = async () => {
    if (!currentChat) return;
    
    try {
      const response = await axios.delete(`${API_URL}/api/chats/${currentChat.id}/members/${user.id}`);
      
      if (response.data.success) {
        // Remove chat from local list
        setChats(prev => prev.filter(chat => chat.id !== currentChat.id));
        
        // Clear current chat
        setCurrentChat(null);
        setMessages([]);
        
        // Show success message
        showSnackbar(`Successfully left chat "${currentChat.name}"`, 'success');
      }
    } catch (err) {
      console.error('Error leaving chat:', err);
      showSnackbar(err.response?.data?.error || 'Error leaving chat', 'error');
    } finally {
      setShowLeaveChatConfirm(false);
    }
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
      <Box style={{
        height: '40px',
        background: '#eee8d5', // Sidebar bg
        display: 'flex',
        alignItems: 'center',
        padding: '0 10px',
        borderBottom: '1px solid #d3d7cf',
        color: '#586e75',
        fontSize: '0.9rem',
        userSelect: 'none'
      }}>
        <Box style={{ display: 'flex', gap: '8px' }}>
          <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#dc322f' }}></span>
          <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#b58900' }}></span>
          <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#859900' }}></span>
        </Box>
        <Typography variant="caption" style={{ marginLeft: '1rem', fontFamily: 'inherit', fontWeight: 'bold' }}>
          Local Chat - IDE Mode
        </Typography>
        <Box style={{ flexGrow: 1 }} />
        <Button
          size="small"
          onClick={handleLogout}
          style={{ textTransform: 'none', color: '#586e75', fontFamily: 'inherit', minWidth: 'auto', padding: '0 8px' }}
        >
          exit(0)
        </Button>
      </Box>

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
          width: '48px',
          background: '#eee8d5',
          borderRight: '1px solid #d3d7cf',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          paddingTop: '1rem'
        }}>
          <Tooltip title="Explorer">
            <IconButton style={{ color: '#073642', marginBottom: '10px' }}>
              <SourceIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Search">
            <IconButton style={{ color: '#93a1a1', marginBottom: '10px' }}>
              <Box style={{ fontWeight: 'bold', fontSize: '1.2rem' }}>○</Box>
            </IconButton>
          </Tooltip>
        </Box>

        {/* Sidebar: File Explorer */}
        <Box style={{
          width: '260px',
          borderRight: '1px solid #d3d7cf',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#f6f3e8', // Slightly different base2
          color: '#586e75'
        }}>
          <Box style={{
            padding: '0.5rem 1rem',
            fontSize: '0.8rem',
            textTransform: 'uppercase',
            fontWeight: 'bold',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <span>EXPLORER</span>
            <Box>
              <IconButton size="small" onClick={() => setShowCreateGroupModal(true)} style={{ padding: 2 }}>
                <FolderIcon fontSize="small" style={{ fontSize: '1rem' }} /> +
              </IconButton>
            </Box>
          </Box>

          <Box style={{ overflowY: 'auto', flex: 1 }}>
            {/* Open Editors Section (optional mock) */}
            <Box style={{ marginBottom: '10px' }}>
              <div style={{ padding: '4px 20px', fontWeight: 'bold', fontSize: '0.8rem', display: 'flex', alignItems: 'center' }}>
                <span style={{ marginRight: '5px' }}>▼</span> OPEN EDITORS
              </div>
              {currentChat && (
                <div style={{
                  padding: '4px 20px 4px 30px',
                  background: '#e6e3d5',
                  color: '#b58900',
                  fontSize: '0.9rem',
                  display: 'flex',
                  alignItems: 'center',
                  cursor: 'pointer'
                }}>
                  <span style={{ marginRight: '6px' }}>×</span>
                  <InsertDriveFileIcon style={{ fontSize: '0.9rem', marginRight: '5px', color: getChatIconColor(currentChat.id, currentChat.type) }} />
                  {currentChat.name}
                </div>
              )}
            </Box>

            {/* Chats List */}
            <Box>
              <div style={{ padding: '4px 20px', fontWeight: 'bold', fontSize: '0.8rem', display: 'flex', alignItems: 'center' }}>
                <span style={{ marginRight: '5px' }}>▼</span> WORKSPACE
              </div>
              {chats.map(chat => {
                const isGroup = chat.type === 'group';
                const Icon = isGroup ? FolderIcon : InsertDriveFileIcon;
                const color = getChatIconColor(chat.id, chat.type);
                const unread = unreadMessages[chat.id] || 0;

                return (
                  <div
                    key={chat.id}
                    onClick={() => loadChat(chat)}
                    style={{
                      padding: '3px 20px 3px 30px',
                      background: currentChat?.id === chat.id ? '#e6e3d5' : 'transparent',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      fontSize: '0.9rem',
                      color: unread ? '#073642' : 'inherit',
                      fontWeight: unread ? 'bold' : 'normal'
                    }}
                  >
                    <Icon style={{ color: color, fontSize: '1rem', marginRight: '6px' }} />
                    <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                      {chat.name}{isGroup ? '' : '.msg'}
                    </span>
                    {unread > 0 && <span style={{ marginLeft: 'auto', background: '#dc322f', color: 'white', borderRadius: '10px', padding: '0 6px', fontSize: '0.7rem' }}>{unread}</span>}
                  </div>
                );
              })}
            </Box>
          </Box>
        </Box>

        {/* Right Main Content */}
        <Box style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: '#fdf6e3' }}>
          {currentChat ? (
            // Chat Interface
            <Box style={{ display: 'flex', flexDirection: 'column', flex: 1, height: '100%' }}>
              {/* Editor Tabs */}
              <Box style={{
                display: 'flex',
                background: '#eee8d5',
                borderBottom: '1px solid #d3d7cf',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <Box style={{ display: 'flex' }}>
                  <div style={{
                    padding: '8px 16px',
                    background: '#fdf6e3', // Active tab
                    color: getChatIconColor(currentChat.id, currentChat.type),
                    borderTop: `2px solid ${getChatIconColor(currentChat.id, currentChat.type)}`,
                    fontSize: '0.9rem',
                    display: 'flex', alignItems: 'center',
                    cursor: 'default'
                  }}>
                    <span style={{ marginRight: '8px', fontWeight: 'bold' }}>{currentChat.name}{currentChat.type === 'group' ? '' : '.msg'}</span>
                    <span style={{ fontSize: '1.2em', cursor: 'pointer', marginLeft: '5px' }} onClick={() => setCurrentChat(null)}>×</span>
                  </div>
                  {/* Simulated inactive tabs */}
                  <div style={{ padding: '8px 16px', color: '#93a1a1', fontSize: '0.9rem', borderRight: '1px solid #d3d7cf' }}>
                    config.json
                  </div>
                </Box>
                
                {/* Leave Chat Button */}
                {currentChat && (
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={<ExitIcon />}
                    onClick={() => setShowLeaveChatConfirm(true)}
                    style={{
                      marginRight: '10px',
                      color: '#dc322f',
                      borderColor: '#dc322f',
                      fontSize: '0.8rem',
                      textTransform: 'none'
                    }}
                  >
                    Leave Chat
                  </Button>
                )}
              </Box>

              {/* Editor Main Area (Messages) */}
              <Box style={{ flex: 1, padding: '10px 0', overflowY: 'auto', background: '#fdf6e3', fontFamily: '"Fira Code", monospace' }}>
                <List disablePadding>
                  {messages.map((message, index) => {
                    const userIndent = getUserIndentation(message.userId);
                    const syntaxColor = getUserSyntaxColor(message.userId);
                    const isMe = message.userId === user.id;
                    const indentSpaces = ' '.repeat(userIndent * 4); // 4 spaces per level

                    return (
                      <ListItem key={message.id} disableGutters style={{ alignItems: 'flex-start', padding: '2px 0' }}>
                        {/* Line Number */}
                        <div style={{
                          width: '40px',
                          textAlign: 'right',
                          paddingRight: '15px',
                          color: '#93a1a1',
                          fontSize: '0.85rem',
                          userSelect: 'none'
                        }}>
                          {index + 1}
                        </div>

                        {/* Code Line Content */}
                        <div style={{ flex: 1, paddingRight: '10px', overflowWrap: 'anywhere' }}>
                          <span style={{ whiteSpace: 'pre' }}>{indentSpaces}</span>
                          <span style={{ color: '#586e75' }}>// {message.senderAlias} [{new Date(message.timestamp).toLocaleTimeString()}]:</span>
                          <br />
                          <span style={{ whiteSpace: 'pre' }}>{indentSpaces}</span>
                          <span style={{ color: syntaxColor }}>
                            {isMe ? 'console.log("' : 'print("'}{message.content}{isMe ? '");' : '")'}
                          </span>
                        </div>
                      </ListItem>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </List>
              </Box>

              <Box style={{ padding: '5px 0', background: '#fdf6e3', borderTop: '2px solid #268bd2' }}>
                <form onSubmit={sendMessage} style={{ display: 'flex', gap: '0', alignItems: 'center', paddingLeft: '10px' }}>
                  <div style={{ color: '#268bd2', marginRight: '10px', fontSize: '1rem', fontWeight: 'bold' }}>&gt;</div>
                  <input
                    placeholder="Type a command (message)..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    style={{
                      flex: 1,
                      backgroundColor: 'transparent',
                      border: 'none',
                      outline: 'none',
                      fontFamily: '"Fira Code", monospace',
                      fontSize: '1rem',
                      color: '#586e75',
                      height: '30px'
                    }}
                  />
                  <Button type="submit" style={{ display: 'none' }}>Send</Button>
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

              <Box style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
                {onlineUsers
                  .filter(u => u.id !== user.id)
                  .map((onlineUser) => (
                    <Box key={onlineUser.id} style={{
                      padding: '1rem',
                      borderRadius: '4px',
                      border: '1px solid #d3d7cf',
                      backgroundColor: '#fdf6e3',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      cursor: 'pointer'
                    }}
                      onClick={() => createPrivateChat(onlineUser.id)}
                    >
                      <InsertDriveFileIcon style={{ color: '#268bd2', fontSize: '2rem', marginBottom: '0.5rem' }} />
                      <Typography variant="subtitle2" style={{ fontFamily: 'inherit', fontWeight: 'bold' }}>{onlineUser.alias}.user</Typography>
                      <Typography variant="caption" style={{ color: '#859900' }}>● Active</Typography>
                    </Box>
                  ))}

                {onlineUsers.filter(u => u.id !== user.id).length === 0 && (
                  <Box style={{ padding: '20px', color: '#586e75' }}>
                          /* No other users currently in the workspace */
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

      {/* Leave Chat Confirmation Dialog */}
      <Dialog
        open={showLeaveChatConfirm}
        onClose={() => setShowLeaveChatConfirm(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Leave Chat</DialogTitle>
        <DialogContent>
          <Typography variant="body1">
            Are you sure you want to leave the chat "{currentChat?.name}"?
          </Typography>
          <Typography variant="body2" color="textSecondary" style={{ marginTop: '10px' }}>
            You will lose access to this chat and its message history. This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowLeaveChatConfirm(false)}>Cancel</Button>
          <Button 
            onClick={handleLeaveChat} 
            variant="contained" 
            color="error"
            style={{ backgroundColor: '#dc322f' }}
          >
            Leave Chat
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