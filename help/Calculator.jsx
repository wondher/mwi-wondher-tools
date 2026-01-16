
import React, { useState, useEffect, useRef } from 'react';
import { initWebSocketTracker, onWsUpdate, getWsState, resetWsSession } from './utils/wsTracker';
import { PRICE_TABLE } from './utils/priceTable';

function Calculator({ minimized, toggleMinimize, onClose }) {
  const [lang, setLang] = useState('pt');
  const [targetHours, setTargetHours] = useState(1);
  const [targetDays, setTargetDays] = useState(0);
  const [currentTab, setCurrentTab] = useState('rates');

  const [wsState, setWsState] = useState(getWsState());
  const [tick, setTick] = useState(0);

  const [size, setSize] = useState({ width: 380, height: 560 });
  const [isResizing, setIsResizing] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    initWebSocketTracker();
    const unsubscribe = onWsUpdate((state) => setWsState(state));
    setWsState(getWsState());
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, []);

  const handleResizeMouseDown = (e) => { e.preventDefault(); e.stopPropagation(); setIsResizing(true); };

  useEffect(() => {
    if (!isResizing) return;
    const handleMouseMove = (e) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      setSize({ width: Math.max(280, Math.min(600, e.clientX - rect.left + 10)), height: Math.max(380, Math.min(900, e.clientY - rect.top + 10)) });
    };
    const handleMouseUp = () => setIsResizing(false);
    document.addEventListener('mousemove', handleMouseMove, true);
    document.addEventListener('mouseup', handleMouseUp, true);
    return () => { document.removeEventListener('mousemove', handleMouseMove, true); document.removeEventListener('mouseup', handleMouseUp, true); };
  }, [isResizing]);

  const sessionStart = wsState.sessionStartTs;
  const now = Date.now() + tick * 0;
  const durationMs = sessionStart ? Math.max(0, now - sessionStart) : 0;
  const durationHours = Math.max(durationMs / 3600000, 0.0001);
  const totalTargetHours = parseFloat(targetHours) + (parseFloat(targetDays) * 24);

  const totalLevelExp = wsState.totalLevelExpGained || 0;
  const totalExp = totalLevelExp || wsState.totalExpGained || 0;
  const skillExpTotal = Math.max(0, (wsState.totalExpGained || 0) - totalLevelExp);

  const rates = {
    encountersPerHour: wsState.encountersCompleted / durationHours,
    estimatedRevenuePerHour: wsState.estimatedValueGained / durationHours,
    coinsPerHour: wsState.coinsGained / durationHours,
    expPerHour: totalExp / durationHours,
    skillExpPerHour: skillExpTotal / durationHours,
  };

  const projections = {
    encounters: rates.encountersPerHour * totalTargetHours,
    estimatedRevenue: rates.estimatedRevenuePerHour * totalTargetHours,
    coins: rates.coinsPerHour * totalTargetHours,
    exp: rates.expPerHour * totalTargetHours,
    skillExp: rates.skillExpPerHour * totalTargetHours,
  };

  if (minimized) {
    return (
      <div style={{ padding: '6px 10px', display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderRadius: '8px', border: '1px solid rgba(168, 85, 247, 0.3)' }}>
        <span style={{ fontWeight: 'bold', fontSize: '0.8rem', color: '#a855f7' }}>W</span>
        {wsState.isInCombat && <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ef4444', animation: 'pulse 1s infinite' }} />}
        <button onClick={toggleMinimize} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '2px', fontSize: '0.7rem' }}>▶</button>
      </div>
    );
  }

  const tabs = [
    { id: 'rates', icon: '📊', label: lang === 'pt' ? 'Taxas' : 'Rates' },
    { id: 'dps', icon: '⚔️', label: 'DPS' },
    { id: 'party', icon: '👥', label: lang === 'pt' ? 'Grupo' : 'Party' },
    { id: 'loot', icon: '💰', label: 'Loot' },
    { id: 'xp', icon: '✨', label: 'XP' },
    { id: 'session', icon: '📈', label: lang === 'pt' ? 'Sessão' : 'Session' },
  ];

  return (
    <div ref={containerRef} style={{ width: `${size.width}px`, height: `${size.height}px`, display: 'flex', flexDirection: 'column', background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', borderRadius: '12px', border: '1px solid rgba(168, 85, 247, 0.25)', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)', overflow: 'hidden', position: 'relative', userSelect: isResizing ? 'none' : 'auto' }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(30, 41, 59, 0.4)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: '0.9rem', fontWeight: 'bold', background: 'linear-gradient(135deg, #a855f7, #ec4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', whiteSpace: 'nowrap' }}>Wondher</span>
          {wsState.isInCombat && (
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444', boxShadow: '0 0 8px #ef4444', animation: 'pulse 1s infinite' }} title="Em combate" />
          )}
        </div>
        <div style={{ display: 'flex', gap: '2px', flexShrink: 0 }}>
          <button onClick={() => setLang(lang === 'en' ? 'pt' : 'en')} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '0.8rem', opacity: 0.6, padding: '4px' }}>{lang === 'en' ? '🇧🇷' : '🇺🇸'}</button>
          <button onClick={toggleMinimize} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'white', opacity: 0.6, padding: '4px', fontSize: '0.8rem' }}>➖</button>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#f87171', opacity: 0.7, padding: '4px', fontSize: '0.8rem' }}>✕</button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(30, 41, 59, 0.2)', flexShrink: 0 }}>
        {tabs.map(tab => (
            <button key={tab.id} onClick={() => setCurrentTab(tab.id)} style={{ flex: 1, padding: '8px 4px', background: currentTab === tab.id ? 'rgba(168, 85, 247, 0.15)' : 'transparent', border: 'none', color: currentTab === tab.id ? '#a855f7' : '#64748b', borderBottom: currentTab === tab.id ? '2px solid #a855f7' : '2px solid transparent', cursor: 'pointer', fontWeight: currentTab === tab.id ? '600' : '400', fontSize: '0.7rem', transition: 'all 0.2s' }}>
                {tab.icon}<span style={{ marginLeft: '3px' }}>{tab.label}</span>
            </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflow: 'auto', padding: '10px', paddingBottom: '28px' }}>
        {currentTab === 'rates' && (
          <RatesTab
            rates={rates}
            projections={projections}
            targetHours={targetHours}
            targetDays={targetDays}
            totalTargetHours={totalTargetHours}
            setTargetHours={setTargetHours}
            setTargetDays={setTargetDays}
            hasData={!!sessionStart}
            lang={lang}
          />
        )}
        {currentTab === 'dps' && <DPSTab wsState={wsState} durationMs={durationMs} lang={lang} />}
        {currentTab === 'party' && <PartyTab wsState={wsState} lang={lang} />}
        {currentTab === 'loot' && <LootTab wsState={wsState} lang={lang} />}
        {currentTab === 'xp' && <XPTab wsState={wsState} durationHours={durationHours} lang={lang} />}
        {currentTab === 'session' && (
          <SessionTab
            wsState={wsState}
            durationMs={durationMs}
            durationHours={durationHours}
            totalExp={totalExp}
            rates={rates}
            projections={projections}
            onReset={() => resetWsSession()}
            lang={lang}
          />
        )}
      </div>

      <div onMouseDown={handleResizeMouseDown} style={{ position: 'absolute', bottom: 0, right: 0, width: '14px', height: '14px', cursor: 'se-resize', zIndex: 100 }}><svg width="14" height="14" viewBox="0 0 14 14" style={{ opacity: 0.3 }}><path d="M12 12L5 12L12 5L12 12Z" fill="#a855f7"/></svg></div>
      {wsState.lastUpdateTs && <div style={{ position: 'absolute', bottom: '4px', left: '8px', fontSize: '0.5rem', color: '#475569' }}>{new Date(wsState.lastUpdateTs).toLocaleTimeString()}</div>}
    </div>
  );
}

// ========== TABS ==========

function RatesTab({ rates, projections, targetHours, targetDays, totalTargetHours, setTargetHours, setTargetDays, hasData, lang }) {
  if (!hasData) {
    return <EmptyState icon="📡" title={lang === 'pt' ? 'Aguardando WebSocket' : 'Waiting for WebSocket'} subtitle={lang === 'pt' ? 'Entre em combate ou abra uma ação para iniciar' : 'Enter combat or start an action to begin'} />;
  }
  return (
    <>
      <section style={{ marginBottom: '12px' }}>
        <h4 style={{ marginBottom: '6px', fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase' }}>{lang === 'pt' ? 'Taxas atuais' : 'Current rates'}</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
            <StatCard label={lang === 'pt' ? 'Encounters/h' : 'Encounters/h'} value={formatNumber(rates.encountersPerHour)} color="#ec4899" />
            <StatCard label={lang === 'pt' ? 'Receita estim./h' : 'Estimated rev/h'} value={formatNumber(rates.estimatedRevenuePerHour)} color="#22c55e" />
            <StatCard label={lang === 'pt' ? 'Moedas/h' : 'Coins/h'} value={formatNumber(rates.coinsPerHour)} color="#eab308" />
            <StatCard label={lang === 'pt' ? 'XP/h' : 'Exp/h'} value={formatNumber(rates.expPerHour)} color="#3b82f6" />
            <StatCard label={lang === 'pt' ? 'XP Skill/h' : 'Skill Exp/h'} value={formatNumber(rates.skillExpPerHour)} color="#8b5cf6" />
          </div>
      </section>
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
           <h4 style={{ fontSize: '0.65rem', color: '#64748b', margin: 0, textTransform: 'uppercase' }}>{lang === 'pt' ? 'Projeções' : 'Projections'}</h4>
           <span style={{ fontSize: '0.7rem', color: '#a855f7', fontWeight: '600' }}>{totalTargetHours.toFixed(0)}h</span>
        </div>
        <div style={{ marginBottom: '8px', padding: '8px', background: 'rgba(30, 41, 59, 0.4)', borderRadius: '6px' }}>
           <div style={{ marginBottom: '6px' }}>
             <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.6rem', color: '#94a3b8', marginBottom: '2px' }}><span>{lang === 'pt' ? 'Horas' : 'Hours'}</span><span>{targetHours}</span></div>
             <input type="range" min="0" max="23" value={targetHours} onChange={(e) => setTargetHours(parseInt(e.target.value))} style={{ width: '100%', height: '3px', accentColor: '#a855f7' }} />
           </div>
           <div>
             <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.6rem', color: '#94a3b8', marginBottom: '2px' }}><span>{lang === 'pt' ? 'Dias' : 'Days'}</span><span>{targetDays}</span></div>
             <input type="range" min="0" max="30" value={targetDays} onChange={(e) => setTargetDays(parseInt(e.target.value))} style={{ width: '100%', height: '3px', accentColor: '#a855f7' }} />
           </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
          <StatCard label={lang === 'pt' ? 'Encounters' : 'Encounters'} value={formatNumber(projections.encounters)} color="#a855f7" />
          <StatCard label={lang === 'pt' ? 'Receita estim.' : 'Estimated rev'} value={formatNumber(projections.estimatedRevenue)} color="#a855f7" />
          <StatCard label={lang === 'pt' ? 'Moedas' : 'Coins'} value={formatNumber(projections.coins)} color="#a855f7" />
          <StatCard label={lang === 'pt' ? 'XP' : 'Exp'} value={formatNumber(projections.exp)} color="#a855f7" />
          <StatCard label={lang === 'pt' ? 'XP Skill' : 'Skill Exp'} value={formatNumber(projections.skillExp)} color="#a855f7" />
        </div>
      </section>
    </>
  );
}

function DPSTab({ wsState, durationMs, lang }) {
  const entries = Object.entries(wsState.playerDamage || {});
  if (entries.length === 0) {
    return <EmptyState icon="⚔️" title={lang === 'pt' ? 'Aguardando Combate' : 'Waiting for Combat'} subtitle={lang === 'pt' ? 'Entre em combate para ver o DPS' : 'Enter combat to see DPS'} />;
  }
  const durationSeconds = Math.max(1, durationMs / 1000);
  const players = entries.map(([name, totalDamage]) => ({
    name,
    totalDamage,
    dps: totalDamage / durationSeconds,
    damageTaken: wsState.playerDamageTaken?.[name] || 0,
    lastAbility: wsState.lastAbilityByPlayer?.[name],
  })).sort((a, b) => b.totalDamage - a.totalDamage);
  const maxDamage = Math.max(...players.map((p) => p.totalDamage), 1);

  return (
    <div>
      <h4 style={{ marginBottom: '10px', fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase' }}>{lang === 'pt' ? 'Dano por Jogador' : 'Damage by Player'}</h4>
      {players.map((player, idx) => (
        <div key={player.name} style={{ marginBottom: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: '600', color: '#e2e8f0' }}>{idx === 0 ? '👑 ' : ''}{player.name}</span>
            <span style={{ fontSize: '0.7rem', color: '#a855f7', fontWeight: '600' }}>{formatNumber(player.dps)} DPS</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ flex: 1, height: '6px', background: 'rgba(30, 41, 59, 0.5)', borderRadius: '3px', overflow: 'hidden' }}>
              <div style={{ width: `${(player.totalDamage / maxDamage) * 100}%`, height: '100%', background: idx === 0 ? 'linear-gradient(90deg, #a855f7, #ec4899)' : '#6366f1', borderRadius: '3px' }} />
            </div>
            <span style={{ fontSize: '0.65rem', color: '#94a3b8', minWidth: '45px', textAlign: 'right' }}>{formatNumber(player.totalDamage)}</span>
          </div>
          <div style={{ marginTop: '4px', paddingLeft: '6px', fontSize: '0.6rem', color: '#64748b', display: 'flex', justifyContent: 'space-between' }}>
            <span>{lang === 'pt' ? 'Dano recebido' : 'Damage taken'}</span>
            <span>{formatNumber(player.damageTaken)}</span>
          </div>
          {player.lastAbility && (
            <div style={{ marginTop: '4px', paddingLeft: '6px', fontSize: '0.6rem', color: '#64748b' }}>
              {lang === 'pt' ? 'Última habilidade' : 'Last ability'}: {formatHrid(player.lastAbility)}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function PartyTab({ wsState, lang }) {
  if (!wsState.players || wsState.players.length === 0) return <EmptyState icon="👥" title={lang === 'pt' ? 'Aguardando Grupo' : 'Waiting for Party'} subtitle={lang === 'pt' ? 'Entre em combate para ver o grupo' : 'Enter combat to see party'} />;
  return (
    <div>
      <h4 style={{ marginBottom: '10px', fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase' }}>{lang === 'pt' ? 'Membros' : 'Members'} ({wsState.players.length})</h4>
      {wsState.players.map(player => {
        const hpPct = (player.currentHP / player.maxHP) * 100;
        const mpPct = (player.currentMP / player.maxMP) * 100;
        return (
          <div key={player.name} style={{ marginBottom: '8px', padding: '8px', background: 'rgba(30, 41, 59, 0.4)', borderRadius: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: '600', color: '#e2e8f0' }}>{player.name}</span>
              <span style={{ fontSize: '0.6rem', color: '#94a3b8', textTransform: 'capitalize' }}>{player.combatStyle}</span>
            </div>
            <div style={{ marginBottom: '4px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.55rem', color: '#94a3b8', marginBottom: '1px' }}><span>HP</span><span>{player.currentHP}/{player.maxHP}</span></div>
              <div style={{ height: '5px', background: 'rgba(0,0,0,0.3)', borderRadius: '2px', overflow: 'hidden' }}><div style={{ width: `${hpPct}%`, height: '100%', background: hpPct > 50 ? '#22c55e' : hpPct > 25 ? '#eab308' : '#ef4444' }} /></div>
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.55rem', color: '#94a3b8', marginBottom: '1px' }}><span>MP</span><span>{player.currentMP}/{player.maxMP}</span></div>
              <div style={{ height: '5px', background: 'rgba(0,0,0,0.3)', borderRadius: '2px', overflow: 'hidden' }}><div style={{ width: `${mpPct}%`, height: '100%', background: '#3b82f6' }} /></div>
            </div>
          </div>
        );
      })}
      {wsState.monsters?.length > 0 && (
        <>
          <h4 style={{ marginTop: '12px', marginBottom: '6px', fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase' }}>{lang === 'pt' ? 'Monstros' : 'Monsters'}</h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
            {wsState.monsters.map((m, i) => <span key={i} style={{ padding: '3px 6px', background: 'rgba(239, 68, 68, 0.1)', borderRadius: '4px', fontSize: '0.65rem', color: '#f87171' }}>{m.name}</span>)}
          </div>
        </>
      )}
    </div>
  );
}

function LootTab({ wsState, lang }) {
    const lootEntries = Object.entries(wsState.loot || {}).sort((a, b) => b[1] - a[1]);
  const unknownEntries = Object.entries(wsState.unknownValueLoot || {}).sort((a, b) => b[1] - a[1]);
    if (lootEntries.length === 0 && !wsState.coinsGained) {
        return <EmptyState icon="💰" title={lang === 'pt' ? 'Nenhum Loot' : 'No Loot'} subtitle={lang === 'pt' ? 'Itens cairão aqui' : 'Items will drop here'} />;
    }

    return (
        <div>
             <h4 style={{ marginBottom: '10px', fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase' }}>{lang === 'pt' ? 'Recursos Obtidos' : 'Loot Collected'}</h4>
             {wsState.coinsGained > 0 && (
                <div style={{ marginBottom: '8px', padding: '8px', background: 'rgba(234, 179, 8, 0.15)', borderRadius: '6px', border: '1px solid rgba(234, 179, 8, 0.3)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.8rem', color: '#facc15', fontWeight: 'bold' }}>🪙 Coins</span>
                    <span style={{ fontSize: '0.9rem', color: '#facc15', fontWeight: 'bold' }}>{formatNumber(wsState.coinsGained)}</span>
                </div>
             )}
             <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                {lootEntries.map(([item, count]) => (
                    <div key={item} style={{ padding: '6px 8px', background: 'rgba(30, 41, 59, 0.4)', borderRadius: '5px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.65rem', color: '#cbd5e1', textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '70%' }} title={formatHrid(item)}>{formatHrid(item)}</span>
                        <span style={{ fontSize: '0.75rem', fontWeight: '600', color: '#a855f7' }}>{formatNumber(count)}</span>
                    </div>
                ))}
            </div>
            {unknownEntries.length > 0 && (
              <div style={{ marginTop: '10px' }}>
                <div style={{ fontSize: '0.6rem', color: '#f59e0b', marginBottom: '6px' }}>{lang === 'pt' ? 'Sem preço na tabela' : 'Missing in price table'}</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                  {unknownEntries.map(([item, count]) => (
                    <div key={item} style={{ padding: '6px 8px', background: 'rgba(245, 158, 11, 0.12)', borderRadius: '5px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.65rem', color: '#fcd34d', textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '70%' }} title={formatHrid(item)}>{formatHrid(item)}</span>
                      <span style={{ fontSize: '0.75rem', fontWeight: '600', color: '#fcd34d' }}>{formatNumber(count)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {lootEntries.length === 0 && !wsState.coinsGained && <div style={{ textAlign: 'center', fontSize: '0.7rem', color: '#64748b', padding: '20px' }}>Waiting for drops...</div>}
        </div>
    );
}

function XPTab({ wsState, durationHours, lang }) {
    const skillEntries = Object.entries(wsState.xpGainedBySkill || {}).filter(([skill]) => skill !== '/skills/total_level');
    if (skillEntries.length === 0) {
        return <EmptyState icon="✨" title={lang === 'pt' ? 'Nenhum XP' : 'No XP'} subtitle={lang === 'pt' ? 'XP de skills aparecerá aqui' : 'Skill XP will appear here'} />;
    }
    const xp = skillEntries.sort((a, b) => b[1] - a[1]);

    return (
        <div>
            <h4 style={{ marginBottom: '10px', fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase' }}>{lang === 'pt' ? 'Ganhos de XP' : 'XP Gains'}</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {xp.map(([skill, amount]) => (
                    <div key={skill} style={{ padding: '8px', background: 'rgba(30, 41, 59, 0.4)', borderRadius: '6px' }}>
                         <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                             <span style={{ fontSize: '0.75rem', fontWeight: '600', color: '#e2e8f0', textTransform: 'capitalize' }}>{formatHrid(skill)}</span>
                             <span style={{ fontSize: '0.75rem', fontWeight: '600', color: '#3b82f6' }}>{formatNumber(amount)} XP</span>
                         </div>
                         <div style={{ fontSize: '0.6rem', color: '#64748b', textAlign: 'right' }}>
                             {formatNumber(amount / Math.max(0.001, durationHours))} XP/h
                         </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function SessionTab({ wsState, durationMs, durationHours, totalExp, rates, projections, onReset, lang }) {
  const handleReset = () => {
    if (confirm(lang === 'pt' ? 'Resetar sessão?' : 'Reset session?')) onReset();
  };

  const handleExport = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      session: wsState,
      derived: {
        durationMs,
        durationHours,
        rates,
        projections,
      },
      priceTable: PRICE_TABLE,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mwi-session-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  if (!wsState.sessionStartTs) {
    return <EmptyState icon="📈" title={lang === 'pt' ? 'Nenhuma Sessão' : 'No Session'} subtitle={lang === 'pt' ? 'Entre em combate para ver os dados' : 'Enter combat to see data'} />;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <h4 style={{ fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase', margin: 0 }}>{lang === 'pt' ? 'Sessão' : 'Session'}</h4>
        <div style={{ display: 'flex', gap: '4px' }}>
          <button onClick={handleExport} style={{ fontSize: '0.55rem', padding: '3px 6px', background: 'rgba(34, 197, 94, 0.15)', border: '1px solid rgba(34, 197, 94, 0.3)', borderRadius: '4px', color: '#4ade80', cursor: 'pointer' }}>📥</button>
          <button onClick={handleReset} style={{ fontSize: '0.55rem', padding: '3px 6px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '4px', color: '#f87171', cursor: 'pointer' }}>🔄</button>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
        <StatCard label={lang === 'pt' ? 'Duração' : 'Duration'} value={formatDuration(Math.floor(durationMs / 1000))} color="#a855f7" />
        <StatCard label={lang === 'pt' ? 'Encounters' : 'Encounters'} value={wsState.encountersCompleted || 0} color="#ec4899" />
        <StatCard label={lang === 'pt' ? 'Dano Total' : 'Total Damage'} value={formatNumber(wsState.partyDamage || 0)} color="#f87171" />
        <StatCard label={lang === 'pt' ? 'Dano Recebido' : 'Damage Taken'} value={formatNumber(wsState.partyDamageTaken || 0)} color="#f59e0b" />
        <StatCard label={lang === 'pt' ? 'Moedas' : 'Coins'} value={formatNumber(wsState.coinsGained || 0)} color="#eab308" />
        <StatCard label={lang === 'pt' ? 'XP Total' : 'Total Exp'} value={formatNumber(totalExp)} color="#3b82f6" />
        <StatCard label={lang === 'pt' ? 'Receita estim.' : 'Estimated rev'} value={formatNumber(wsState.estimatedValueGained || 0)} color="#22c55e" />
      </div>
    </div>
  );
}

function EmptyState({ icon, title, subtitle }) {
  return <div style={{ textAlign: 'center', padding: '20px 12px', color: '#64748b', fontSize: '0.8rem', background: 'rgba(30, 41, 59, 0.3)', borderRadius: '8px', border: '1px dashed rgba(100, 116, 139, 0.2)' }}><div style={{ fontSize: '1.8rem', marginBottom: '6px' }}>{icon}</div><div style={{ fontWeight: '500', color: '#94a3b8', marginBottom: '3px' }}>{title}</div><div style={{ fontSize: '0.7rem' }}>{subtitle}</div></div>;
}

function StatCard({ label, value, color }) {
  return <div style={{ padding: '6px 8px', background: 'rgba(30, 41, 59, 0.4)', borderRadius: '6px' }}><div style={{ fontSize: '0.55rem', color: '#64748b', marginBottom: '1px' }}>{label}</div><div style={{ fontSize: '0.9rem', fontWeight: '700', color }}>{value}</div></div>;
}

function formatNumber(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(num);
}

function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatHrid(hrid) {
  if (!hrid) return '';
  return hrid.split('/').pop().replace(/_/g, ' ');
}

export default Calculator;
