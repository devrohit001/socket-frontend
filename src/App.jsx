import { io } from "socket.io-client";
import { useEffect, useState, useRef, useMemo } from "react";
import { Send } from "lucide-react";
import axios from "axios";

// 🔹 build nested tree from flat messages
function buildTree(messages) {
  const map = new Map();
  messages.forEach((m) => map.set(m._id, { ...m, children: [] }));
  const roots = [];
  map.forEach((m) => {
    if (m.replyTo && map.has(m.replyTo)) {
      map.get(m.replyTo).children.push(m);
    } else {
      roots.push(m);
    }
  });

  return roots;
}

// 🔹 recursive comment/message component
function MessageNode({ node, userId, onReply }) {
  const isMine = node.senderID._id === userId;
  const [showReplyBox, setShowReplyBox] = useState(false);
  const [replyText, setReplyText] = useState("");

  return (
    <div className="ml-4 mt-2">
      <div
        className={`p-2 rounded-lg shadow-sm ${
          isMine ? "bg-blue-600 text-white" : "bg-gray-200 text-black"
        }`}
      >
        <div className="text-xs opacity-70 ">
          {node.senderID.name}
           
          ({node.senderID.role})
        </div>
        <div>{node.message}</div>
        <button
          className="text-xs mt-1 underline"
          onClick={() => setShowReplyBox(!showReplyBox)}
        >
          Reply
        </button>
      </div>

      {showReplyBox && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!replyText.trim()) return;
            onReply(replyText, node._id); // send reply with parentId
            setReplyText("");
            setShowReplyBox(false);
          }}
          className="ml-4 mt-1"
        >
          <input
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            className="border rounded px-2 py-1 w-60"
            placeholder="Write reply..."
          />
        </form>
      )}

      {node.children.map((child) => (
        <MessageNode
          key={child._id}
          node={child}
          userId={userId}
          onReply={onReply}
        />
      ))}
    </div>
  );
}

export default function App() {
  const [reportId, setReportId] = useState("64f1a234bcde5678f9012341");
  const [userId, setUserId] = useState("68b084da2aa5e4fa293c092a");

  const [messages, setMessages] = useState([]);
  const [msg, setMsg] = useState("");
  const socketRef = useRef(null);

  // fetch old messages
  const fetchMessages = async () => {
    try {
      const res = await axios.get(
        `http://localhost:4000/api/messages/${reportId}`
      );
      setMessages(res.data);
    } catch (err) {
      console.error("❌ Failed to fetch messages:", err.message);
    }
  };

  // send top-level message (not a reply)
  const sendMessage = (e) => {
    e.preventDefault();
    if (!msg.trim()) return;

    socketRef.current.emit("sendMessage", {
      reportId,
      userId,
      msg,
      replyTo: null, // 🔹 no parent, top-level
    });
    setMsg("");
  };

  // send reply handler (passed to MessageNode)
  const handleReply = (replyText, parentId) => {
    socketRef.current.emit("sendMessage", {
      reportId,
      userId,
      msg: replyText,
      replyTo: parentId,
    });
  };

  useEffect(() => {
    if (!reportId || !userId) {
      alert("Please enter Report ID and User ID");
      return;
    }

    fetchMessages();

    socketRef.current = io("http://localhost:4000");
    socketRef.current.emit("joinRoom", { reportId, userId });

    socketRef.current.on("receiveMessage", (newMessage) => {
      setMessages((prev) => [...prev, newMessage]);
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);
const tree = useMemo(() => buildTree(messages), [messages]);
  console.log(tree);
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 to-purple-100 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg flex flex-col overflow-hidden">
        <div className="bg-blue-600 text-white px-4 py-3 flex justify-between items-center">
          <h2 className="font-semibold">Room: {reportId}</h2>
          <span className="text-sm">User: {userId}</span>
        </div>

        <div className="flex-1 p-4 overflow-y-auto bg-gray-50">
          {tree.length === 0 ? (
            <p className="text-gray-500 text-center mt-10">
              No messages yet. Start the conversation!
            </p>
          ) : (
            tree.map((node) => (
              <MessageNode
                key={node._id}
                node={node}
                userId={userId}
                onReply={handleReply}
              />
            ))
          )}
        </div>

        <form
          onSubmit={sendMessage}
          className="flex items-center border-t p-3 bg-white"
        >
          <input
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 border rounded-full px-4 py-2 focus:ring-2 focus:ring-blue-400 outline-none"
          />
          <button
            type="submit"
            className="ml-3 bg-blue-600 p-2 rounded-full text-white hover:bg-blue-700 transition"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
