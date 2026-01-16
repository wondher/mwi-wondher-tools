import React, { useState, useRef, useEffect } from 'react';
import Calculator from './Calculator';
// import './index.css'; // Removed in favor of manual injection

function Overlay() {
  const [isVisible, setIsVisible] = useState(true);
  const [minimized, setMinimized] = useState(false);
  const [position, setPosition] = useState({ x: 20, y: 20 });
  const draggingRef = useRef(false);
  const offsetRef = useRef({ x: 0, y: 0 });

  const handleMouseDown = (e) => {
    // Only drag from header/background, not inputs
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'BUTTON') return;
    
    draggingRef.current = true;
    offsetRef.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y
    };
  };

  const handleMouseMove = (e) => {
    if (draggingRef.current) {
      setPosition({
        x: e.clientX - offsetRef.current.x,
        y: e.clientY - offsetRef.current.y
      });
    }
  };

  const handleMouseUp = () => {
    draggingRef.current = false;
  };

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  if (!isVisible) return (
     <button 
        style={{ position: 'fixed', bottom: 20, right: 20, zIndex: 9999, padding: '10px', background: '#6366f1', color: 'white', border: 'none', borderRadius: '50%', cursor: 'pointer', boxShadow: '0 4px 10px rgba(0,0,0,0.3)' }}
        onClick={() => setIsVisible(true)}
     >
       ⚔️
     </button>
  );

  return (
    <div 
      style={{
        position: 'fixed',
        top: position.y,
        left: position.x,
        zIndex: 9999,
        background: 'rgba(9, 9, 11, 0.95)',
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: '16px',
        boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
        width: minimized ? 'auto' : 'auto',
        color: 'white',
        cursor: draggingRef.current ? 'grabbing' : 'grab',
        fontFamily: "'Inter', sans-serif"
      }}
      onMouseDown={handleMouseDown}
    >
      <Calculator 
         minimized={minimized} 
         toggleMinimize={() => setMinimized(!minimized)} 
         onClose={() => setIsVisible(false)} 
      />
    </div>
  );
}

export default Overlay;
