import { useEffect, useState, useRef } from 'react';
import { Hash, Send, Plus, User } from 'lucide-react';

interface Message {
  id: string;
  topicId: string;
  user: string;
  text: string;
  timestamp: number;
}

interface Topic {
  id: string;
  name: string;
}

export default function App() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeTopic, setActiveTopic] = useState<string>('general');
  const [currentUser, setCurrentUser] = useState<string>('');
  const [inputText, setInputText] = useState('');
  const [newTopicName, setNewTopicName] = useState('');
  const [isCreatingTopic, setIsCreatingTopic] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Generate a random username if not set
    const savedUser = localStorage.getItem('chat_username');
    if (savedUser) {
      setCurrentUser(savedUser);
    } else {
      const newUser = `User${Math.floor(Math.random() * 10000)}`;
      setCurrentUser(newUser);
      localStorage.setItem('chat_username', newUser);
    }

    // Fetch initial data
    fetch('/api/topics')
      .then(res => res.json())
      .then(setTopics);

    // Setup SSE
    const eventSource = new EventSource('/api/events');
    
    eventSource.addEventListener('topic_created', (e) => {
      const newTopic = JSON.parse(e.data);
      setTopics(prev => {
        if (prev.find(t => t.id === newTopic.id)) return prev;
        return [...prev, newTopic];
      });
    });

    eventSource.addEventListener('message_created', (e) => {
      const newMsg = JSON.parse(e.data);
      setMessages(prev => {
        if (prev.find(m => m.id === newMsg.id)) return prev;
        return [...prev, newMsg];
      });
    });

    return () => {
      eventSource.close();
    };
  }, []);

  useEffect(() => {
    // Fetch messages when topic changes
    fetch(`/api/messages/${activeTopic}`)
      .then(res => res.json())
      .then(setMessages);
  }, [activeTopic]);

  useEffect(() => {
    // Scroll to bottom when messages change
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeTopic]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const text = inputText;
    setInputText('');

    await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topicId: activeTopic,
        user: currentUser,
        text
      })
    });
  };

  const handleCreateTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicName.trim()) return;

    const res = await fetch('/api/topics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newTopicName })
    });

    if (res.ok) {
      const topic = await res.json();
      setActiveTopic(topic.id);
      setNewTopicName('');
      setIsCreatingTopic(false);
    }
  };

  const activeTopicName = topics.find(t => t.id === activeTopic)?.name || activeTopic;
  const activeMessages = messages.filter(m => m.topicId === activeTopic);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#FFFFFF]" style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" }}>
      {/* Sidebar */}
      <aside className="w-[260px] bg-[#1A1D21] text-[#D1D2D3] flex flex-col border-r border-[#333]">
        <div className="p-[20px] border-b border-white/10 font-[800] text-[18px] flex justify-between items-center text-white">
          <span>Nexus Engineering</span>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          <div className="pt-[20px] pb-[10px]">
            <div className="flex items-center justify-between px-[20px] pb-[8px]">
              <h2 className="text-[12px] uppercase text-[#ABABAD] tracking-[0.5px]">Channels</h2>
              <button 
                onClick={() => setIsCreatingTopic(!isCreatingTopic)}
                className="text-[#ABABAD] hover:text-white transition-colors"
              >
                <Plus size={16} />
              </button>
            </div>

            {isCreatingTopic && (
              <form onSubmit={handleCreateTopic} className="px-[20px] mb-4">
                <input
                  type="text"
                  value={newTopicName}
                  onChange={e => setNewTopicName(e.target.value)}
                  placeholder="new-topic"
                  className="w-full bg-[#2D3136] text-white text-[15px] rounded px-2 py-1 border border-[#333] focus:outline-none focus:border-[#1264A3]"
                  autoFocus
                />
              </form>
            )}

            <nav className="flex flex-col">
              {topics.map(topic => (
                <button
                  key={topic.id}
                  onClick={() => setActiveTopic(topic.id)}
                  className={`px-[20px] py-[8px] flex items-center text-[15px] transition-colors ${
                    activeTopic === topic.id 
                      ? 'bg-[#1264A3] text-white' 
                      : 'hover:bg-[#2D3136]'
                  }`}
                >
                  <span className="mr-[10px] opacity-70">#</span>
                  {topic.name}
                </button>
              ))}
            </nav>
          </div>

          <div className="pt-[20px] pb-[10px]">
             <div className="text-[12px] uppercase text-[#ABABAD] px-[20px] pb-[8px] tracking-[0.5px]">Direct Messages</div>
             <div className="px-[20px] py-[8px] flex items-center text-[15px] hover:bg-[#2D3136] cursor-pointer">
                <div className="w-[10px] h-[10px] rounded-full bg-[#2BAC76] mr-[10px]"></div>
                {currentUser} (You)
             </div>
          </div>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col bg-[#FFFFFF]">
        {/* Header */}
        <header className="h-[64px] border-b border-[#E2E2E2] px-[24px] flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-[18px] font-[700] text-[#1D1C1D]"># {activeTopicName}</h2>
            <span className="text-[13px] text-[#616061]">Real-time development updates</span>
          </div>
        </header>

        {/* Messages */}
        <section className="flex-1 overflow-y-auto p-[24px] flex flex-col gap-[20px]">
          {activeMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-[#616061]">
              <Hash size={48} className="mb-4 opacity-20" />
              <p>No messages yet in #{activeTopicName}</p>
              <p className="text-sm mt-1">Be the first to say hello!</p>
            </div>
          ) : (
            activeMessages.map((msg, index) => {
              const prevMsg = activeMessages[index - 1];
              const showHeader = !prevMsg || prevMsg.user !== msg.user || (msg.timestamp - prevMsg.timestamp > 5 * 60 * 1000);
              
              // Generate a consistent color for the avatar based on username
              const colors = ['#611f69', '#ecb22e', '#e01e5a', '#2BAC76', '#1264A3'];
              const colorIndex = msg.user.length % colors.length;
              const avatarColor = colors[colorIndex];

              return (
                <div key={msg.id} className={`flex gap-[12px] ${!showHeader ? 'mt-[-16px]' : ''}`}>
                  {showHeader ? (
                    <div 
                      className="w-[36px] h-[36px] rounded-[4px] shrink-0 flex items-center justify-center text-white font-bold text-sm"
                      style={{ backgroundColor: avatarColor }}
                    >
                      {msg.user.substring(0, 1).toUpperCase()}
                    </div>
                  ) : (
                    <div className="w-[36px] shrink-0"></div>
                  )}
                  
                  <div className="flex flex-col">
                    {showHeader && (
                      <div className="flex items-baseline gap-[8px] mb-[4px]">
                        <span className="font-[900] text-[15px] text-[#1D1C1D]">{msg.user}</span>
                        <span className="text-[12px] text-[#616061]">
                          {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    )}
                    <div className="text-[15px] leading-[1.5] text-[#1D1C1D] break-words">
                      {msg.text}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </section>

        {/* Input Area */}
        <footer className="p-[20px_24px_24px_24px] shrink-0">
          <form onSubmit={handleSendMessage} className="border border-[#8D8D8E] rounded-[8px] p-[12px] min-h-[100px] flex flex-col justify-between focus-within:border-[#1264A3] focus-within:shadow-[0_0_0_1px_#1264A3] transition-shadow bg-white">
            <input
              type="text"
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              placeholder={`Message #${activeTopicName}`}
              className="w-full bg-transparent text-[15px] text-[#1D1C1D] placeholder-[#999] focus:outline-none"
            />
            <div className="flex gap-[12px] border-t border-[#EEE] pt-[8px] mt-[8px] items-center">
              <div className="w-[24px] h-[24px] bg-[#F2F2F2] rounded-[3px]"></div>
              <div className="w-[24px] h-[24px] bg-[#F2F2F2] rounded-[3px]"></div>
              <div className="w-[24px] h-[24px] bg-[#F2F2F2] rounded-[3px]"></div>
              <div className="flex-1"></div>
              <button
                type="submit"
                disabled={!inputText.trim()}
                className="bg-[#1264A3] text-white border-none rounded-[4px] px-[12px] py-[6px] font-bold self-end cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                Send
              </button>
            </div>
          </form>
        </footer>
      </main>
    </div>
  );
}
