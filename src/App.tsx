import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, Users, Send, Copy, ArrowLeft, LogOut, ShieldCheck } from 'lucide-react';

type Message = {
  type: 'chat' | 'system';
  content: string;
  sender?: string;
  timestamp: string;
};

export default function App() {
  const [view, setView] = useState<'home' | 'setup' | 'chat'>('home');
  const [mode, setMode] = useState<'create' | 'join' | null>(null);
  const [roomCode, setRoomCode] = useState('');
  const [username, setUsername] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  
  const [memberCount, setMemberCount] = useState(1);
  const [serverId, setServerId] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  
  const socketRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const generateRoomCode = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  };

  const handleCreateRoom = () => {
    const code = generateRoomCode();
    setRoomCode(code);
    setMode('create');
    setView('setup');
  };

  const handleJoinRoom = () => {
    setMode('join');
    setView('setup');
  };

  useEffect(() => {
    const interval = setInterval(() => {
      if (socketRef.current?.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({ type: 'ping' }));
      }
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const connectToRoom = () => {
    if (!username.trim() || !roomCode.trim()) return;

    setConnectionStatus('connecting');
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(`${protocol}//${window.location.host}`);

    socket.onopen = () => {
      setConnectionStatus('connected');
      setIsConnected(true);
      socket.send(JSON.stringify({
        type: 'join',
        roomCode: String(roomCode).trim(),
        username
      }));
    };

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      if (data.type === 'joined') {
        setMemberCount(data.memberCount);
        setMessages([{
          type: 'system',
          content: `Joined room ${data.roomCode}`,
          timestamp: new Date().toISOString()
        }]);
        setView('chat');
        return;
      }

      if (data.memberCount !== undefined) setMemberCount(data.memberCount);

      setMessages((prev) => {
        if (data.id && prev.some(m => (m as any).id === data.id)) return prev;
        return [...prev, data];
      });
    };

    socket.onclose = () => {
      setConnectionStatus('disconnected');
      setIsConnected(false);
      // Attempt to reconnect if we were in a room
      if (view === 'chat') {
        setTimeout(connectToRoom, 2000);
      }
    };

    socketRef.current = socket;
  };

  const sendMessage = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputMessage.trim() || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;

    const messageData = {
      type: 'chat',
      content: inputMessage,
      sender: username
    };

    socketRef.current.send(JSON.stringify(messageData));
    setInputMessage('');
  };

  const leaveRoom = () => {
    socketRef.current?.close();
    setView('home');
    setMessages([]);
    setRoomCode('');
    setUsername('');
    setServerId(null);
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(roomCode);
  };

  const copyShareLink = () => {
    navigator.clipboard.writeText(window.location.href);
    alert('Link copied! Send this EXACT link to your friend.');
  };

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#1A1A1A] font-sans selection:bg-indigo-100">
      <div className="max-w-md mx-auto min-h-screen flex flex-col p-4 md:p-6">
        
        <AnimatePresence mode="wait">
          {view === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex-1 flex flex-col justify-center space-y-8"
            >
              <div className="text-center space-y-2">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-white rounded-2xl shadow-sm border border-black/5 mb-4">
                  <MessageSquare className="w-8 h-8 text-indigo-600" />
                </div>
                <h1 className="text-4xl font-bold tracking-tight">SyncChat</h1>
                <p className="text-neutral-500">Secure, real-time room-based chat.</p>
              </div>

              <div className="grid gap-4">
                <button
                  onClick={handleCreateRoom}
                  className="group relative flex items-center justify-between p-6 bg-white rounded-2xl border border-black/5 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all text-left"
                >
                  <div>
                    <h3 className="font-semibold text-lg">Create a Room</h3>
                    <p className="text-sm text-neutral-500">Start a new private session</p>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                    <Users className="w-5 h-5" />
                  </div>
                </button>

                <button
                  onClick={handleJoinRoom}
                  className="group relative flex items-center justify-between p-6 bg-white rounded-2xl border border-black/5 shadow-sm hover:shadow-md hover:border-emerald-200 transition-all text-left"
                >
                  <div>
                    <h3 className="font-semibold text-lg">Join a Room</h3>
                    <p className="text-sm text-neutral-500">Connect with an existing code</p>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                </button>
              </div>
            </motion.div>
          )}

          {view === 'setup' && (
            <motion.div
              key="setup"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col justify-center space-y-6"
            >
              <button 
                onClick={() => setView('home')}
                className="inline-flex items-center text-sm text-neutral-500 hover:text-black transition-colors"
              >
                <ArrowLeft className="w-4 h-4 mr-2" /> Back to home
              </button>

              <div className="bg-white p-8 rounded-3xl shadow-sm border border-black/5 space-y-6">
                <h2 className="text-2xl font-bold">
                  {mode === 'create' ? 'Room Created' : 'Join Room'}
                </h2>

                {mode === 'create' ? (
                  <div className="space-y-4">
                    <label className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Your Room Code</label>
                    <div className="flex items-center justify-between p-4 bg-neutral-50 rounded-xl border border-black/5">
                      <span className="text-3xl font-mono font-bold tracking-widest text-indigo-600">{roomCode}</span>
                      <button 
                        onClick={copyToClipboard}
                        className="p-2 hover:bg-white rounded-lg transition-colors"
                      >
                        <Copy className="w-5 h-5 text-neutral-400" />
                      </button>
                    </div>
                    <p className="text-sm text-neutral-500 italic">Share this 6-digit code with your friend.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Enter Room Code</label>
                    <input
                      type="text"
                      maxLength={6}
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="000000"
                      className="w-full p-4 text-3xl font-mono font-bold tracking-widest text-center bg-neutral-50 rounded-xl border border-black/5 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Your Name</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full p-4 bg-neutral-50 rounded-xl border border-black/5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                  />
                </div>

                <button
                  onClick={connectToRoom}
                  disabled={!username.trim() || roomCode.length !== 6}
                  className="w-full py-4 bg-black text-white rounded-xl font-semibold shadow-lg hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  Start Chatting
                </button>
              </div>
            </motion.div>
          )}

          {view === 'chat' && (
            <motion.div
              key="chat"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col h-full max-h-screen"
            >
              {/* Chat Header */}
              <div className="flex items-center justify-between py-4 border-bottom border-black/5">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold">
                    {roomCode.slice(0, 2)}
                  </div>
                  <div>
                    <h3 className="font-bold leading-tight">Room {roomCode}</h3>
                    <div className="flex items-center text-xs text-emerald-600 font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse"></span>
                      {memberCount} {memberCount === 1 ? 'User' : 'Users'} Online
                    </div>
                  </div>
                </div>
                <button 
                  onClick={leaveRoom}
                  className="p-2 text-neutral-400 hover:text-red-500 transition-colors"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>

              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto py-6 space-y-4 scrollbar-hide">
                {messages.length <= 1 && memberCount === 1 && (
                  <div className="flex flex-col items-center justify-center h-full space-y-4 text-center px-6">
                    <div className="w-12 h-12 bg-indigo-50 rounded-full flex items-center justify-center animate-bounce">
                      <Users className="w-6 h-6 text-indigo-600" />
                    </div>
                    <div className="space-y-1">
                      <p className="font-bold text-neutral-800">Waiting for friend...</p>
                      <p className="text-xs text-neutral-500">
                        Give them code <span className="font-mono font-bold text-indigo-600">{roomCode}</span>
                      </p>
                    </div>
                  </div>
                )}
                
                {messages.map((msg, i) => (
                  <div 
                    key={i} 
                    className={`flex ${msg.type === 'system' ? 'justify-center' : msg.sender === username ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.type === 'system' ? (
                      <span className="text-[10px] uppercase tracking-widest font-bold text-neutral-400 bg-neutral-100 px-3 py-1 rounded-full">
                        {msg.content}
                      </span>
                    ) : (
                      <div className={`max-w-[80%] space-y-1 ${msg.sender === username ? 'items-end' : 'items-start'}`}>
                        {msg.sender !== username && (
                          <span className="text-[10px] font-bold text-neutral-400 ml-1 uppercase tracking-tighter">
                            {msg.sender}
                          </span>
                        )}
                        <div className={`p-4 rounded-2xl text-sm shadow-sm ${
                          msg.sender === username 
                            ? 'bg-indigo-600 text-white rounded-tr-none' 
                            : 'bg-white text-black border border-black/5 rounded-tl-none'
                        }`}>
                          {msg.content}
                        </div>
                        <span className="text-[9px] text-neutral-400 px-1">
                          {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* Input Area */}
              <form 
                onSubmit={sendMessage}
                className="py-4 flex flex-col space-y-2"
              >
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 p-4 bg-white rounded-2xl border border-black/5 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                  />
                  <button
                    type="submit"
                    disabled={!inputMessage.trim() || connectionStatus !== 'connected'}
                    className="w-12 h-12 bg-black text-white rounded-2xl flex items-center justify-center shadow-lg hover:bg-neutral-800 disabled:opacity-50 transition-all"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </div>
                
                <div className="flex items-center justify-between px-2">
                  <div className="flex items-center space-x-2">
                    <span className={`w-2 h-2 rounded-full ${
                      connectionStatus === 'connected' ? 'bg-emerald-500' : 
                      connectionStatus === 'connecting' ? 'bg-amber-500 animate-pulse' : 'bg-red-500'
                    }`} />
                    <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest">
                      {connectionStatus}
                    </span>
                  </div>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
