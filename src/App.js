import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase, supabaseConfigured } from './supabase';

// ─── Constants ───────────────────────────────────────────────────────────────
const CATEGORIES = ['Genel', 'Proje', 'Fikir', 'Önemli', 'Arşiv'];
const COLORS = ['#f5c842', '#f07c3e', '#e05c8a', '#5dbf8e', '#5aa8e0', '#a87de0'];
const PRESET_USERS = ['Ahmet', 'Selin', 'Burak', 'Deniz', 'Merve'];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function timeAgo(ts) {
  const diff = Math.floor((Date.now() - new Date(ts)) / 60000);
  if (diff < 1)  return 'Az önce';
  if (diff < 60) return `${diff}dk önce`;
  if (diff < 1440) return `${Math.floor(diff/60)}sa önce`;
  return `${Math.floor(diff/1440)}g önce`;
}
function isValidUrl(s) { try { new URL(s.startsWith('http') ? s : 'https://'+s); return true; } catch { return false; } }
function normalizeUrl(s) { return s.startsWith('http') ? s : 'https://'+s; }
function urlHost(s) { try { return new URL(s).hostname.replace('www.',''); } catch { return s; } }

// ─── Sub-components ───────────────────────────────────────────────────────────
function Avatar({ name, size = 28 }) {
  const initials = name.slice(0,2).toUpperCase();
  const hue = [...name].reduce((a,c)=>a+c.charCodeAt(0),0)%360;
  return (
    <span style={{
      display:'inline-flex',alignItems:'center',justifyContent:'center',
      width:size,height:size,borderRadius:'50%',
      background:`hsl(${hue},52%,44%)`,color:'#fff',
      fontWeight:800,fontSize:size*0.38,flexShrink:0,letterSpacing:'-0.02em',
    }}>{initials}</span>
  );
}

function Tag({ children, color, active, onClick, small }) {
  const [h,setH]=useState(false);
  return (
    <button onClick={onClick}
      onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
      style={{
        padding: small ? '3px 10px' : '6px 14px',
        borderRadius:9,fontSize:small?10:11,fontWeight:700,
        border:`1.5px solid ${active||h ? color : '#2a2a4a'}`,
        background: active ? `${color}22` : h ? `${color}11` : 'transparent',
        color: active||h ? color : '#6665a0',
        cursor:'pointer',transition:'all 0.15s',textTransform:'uppercase',letterSpacing:'0.06em',
      }}>{children}</button>
  );
}

function IconBtn({ icon, label, onClick, color='#6665a0', danger }) {
  const [h,setH]=useState(false);
  return (
    <button title={label} onClick={onClick}
      onMouseEnter={()=>setH(true)} onMouseLeave={()=>setH(false)}
      style={{
        background: h ? (danger?'#e05c8a22':`${color}22`) : 'transparent',
        border:'none',borderRadius:8,width:32,height:32,cursor:'pointer',
        fontSize:15,display:'flex',alignItems:'center',justifyContent:'center',
        color: h ? (danger?'#e05c8a':color) : '#6665a0',
        transition:'all 0.15s',
      }}>{icon}</button>
  );
}

function LinkChip({ url, onRemove }) {
  return (
    <span style={{
      display:'inline-flex',alignItems:'center',gap:5,
      padding:'3px 10px 3px 8px',borderRadius:20,
      background:'#1a1a35',border:'1px solid #2a2a4a',
      color:'#8ab4f8',fontSize:11,fontWeight:600,
    }}>
      🔗
      <a href={url} target="_blank" rel="noopener noreferrer"
        style={{color:'inherit',textDecoration:'none'}}>{urlHost(url)}</a>
      {onRemove && (
        <button onClick={onRemove} style={{
          background:'none',border:'none',color:'#e05c8a',cursor:'pointer',
          fontSize:14,padding:0,lineHeight:1,marginLeft:2,
        }}>×</button>
      )}
    </span>
  );
}

// ─── Rich Text Toolbar ────────────────────────────────────────────────────────
function RichToolbar({ onFormat }) {
  const btns = [
    { icon:'B', cmd:'bold',        tip:'Kalın (Ctrl+B)',  style:{fontWeight:800} },
    { icon:'I', cmd:'italic',      tip:'İtalik (Ctrl+I)', style:{fontStyle:'italic'} },
    { icon:'U', cmd:'underline',   tip:'Altçizgi (Ctrl+U)', style:{textDecoration:'underline'} },
    { icon:'S', cmd:'strikeThrough',tip:'Üstçizgi',       style:{textDecoration:'line-through'} },
    { icon:'• Liste', cmd:'insertUnorderedList', tip:'Madde işareti', style:{} },
    { icon:'1. Liste', cmd:'insertOrderedList',  tip:'Numaralı liste', style:{} },
    { icon:'❝', cmd:'formatBlock', tip:'Alıntı', val:'blockquote', style:{} },
    { icon:'— HR', cmd:'insertHorizontalRule', tip:'Çizgi', style:{} },
  ];
  return (
    <div style={{
      display:'flex',flexWrap:'wrap',gap:3,padding:'8px 10px',
      background:'#181830',borderRadius:'10px 10px 0 0',
      borderBottom:'1px solid #2a2a4a',
    }}>
      {btns.map(b=>(
        <button key={b.cmd} title={b.tip}
          onMouseDown={e=>{ e.preventDefault(); onFormat(b.cmd, b.val); }}
          style={{
            padding:'4px 9px',borderRadius:7,border:'1px solid #2a2a4a',
            background:'#1a1a32',color:'#b0afcc',fontSize:11,cursor:'pointer',
            ...b.style, transition:'background 0.1s',
          }}
          onMouseEnter={e=>e.currentTarget.style.background='#2a2a50'}
          onMouseLeave={e=>e.currentTarget.style.background='#1a1a32'}
        >{b.icon}</button>
      ))}
    </div>
  );
}

// ─── Note Modal (create / edit) ───────────────────────────────────────────────
const IS = {
  background:'#181830',border:'1.5px solid #2a2a4a',
  borderRadius:10,padding:'10px 13px',color:'#edeaf8',
  fontSize:13.5,fontFamily:"'DM Sans',sans-serif",width:'100%',
  boxSizing:'border-box',outline:'none',
};

function NoteModal({ open, onClose, onSave, editNote, currentUser, saving }) {
  const [title,   setTitle]   = useState('');
  const [category,setCat]     = useState('Genel');
  const [color,   setColor]   = useState(COLORS[0]);
  const [links,   setLinks]   = useState([]);
  const [linkIn,  setLinkIn]  = useState('');
  const [linkErr, setLinkErr] = useState(false);
  const editorRef = useRef(null);

  useEffect(()=>{
    if (!open) return;
    if (editNote) {
      setTitle(editNote.title); setCat(editNote.category);
      setColor(editNote.color); setLinks(editNote.links||[]);
      setTimeout(()=>{
        if(editorRef.current) editorRef.current.innerHTML = editNote.content||'';
      },50);
    } else {
      setTitle(''); setCat('Genel'); setColor(COLORS[0]); setLinks([]);
      setTimeout(()=>{
        if(editorRef.current) editorRef.current.innerHTML='';
      },50);
    }
    setLinkIn(''); setLinkErr(false);
  },[editNote,open]);

  const format = (cmd,val)=> document.execCommand(cmd,false,val||null);

  const addLink = ()=>{
    const v = linkIn.trim();
    if(!v||!isValidUrl(v)){setLinkErr(true);return;}
    setLinks(l=>[...l,normalizeUrl(v)]);
    setLinkIn(''); setLinkErr(false);
  };

  const handleSave = ()=>{
    const content = editorRef.current?.innerHTML||'';
    const text = editorRef.current?.innerText?.trim()||'';
    if(!title.trim()||!text) return;
    onSave({title:title.trim(),content,category,color,links});
  };

  if(!open) return null;
  const valid = title.trim();

  return (
    <div style={{
      position:'fixed',inset:0,background:'#00000095',
      display:'flex',alignItems:'center',justifyContent:'center',
      zIndex:100,backdropFilter:'blur(7px)',
    }} onClick={e=>e.target===e.currentTarget&&!saving&&onClose()}>
      <div style={{
        background:'#0f0f24',border:'1.5px solid #2a2a4a',
        borderRadius:22,width:'min(600px,96vw)',
        display:'flex',flexDirection:'column',gap:0,
        boxShadow:'0 28px 80px #000000cc',
        maxHeight:'93vh',overflow:'hidden',
      }}>
        {/* Header */}
        <div style={{
          padding:'22px 26px 18px',borderBottom:'1px solid #1a1a32',
          display:'flex',alignItems:'center',justifyContent:'space-between',
        }}>
          <span style={{fontFamily:"'Fraunces',serif",fontSize:20,fontWeight:700,color:'#edeaf8'}}>
            {editNote ? '✏️ Notu Düzenle' : '✨ Yeni Not'}
          </span>
          <button onClick={onClose} disabled={saving}
            style={{background:'none',border:'none',color:'#6665a0',fontSize:22,cursor:'pointer'}}>✕</button>
        </div>

        {/* Scrollable body */}
        <div style={{overflowY:'auto',padding:'20px 26px',display:'flex',flexDirection:'column',gap:14}}>
          {/* Color picker */}
          <div style={{display:'flex',gap:8,alignItems:'center'}}>
            <span style={{fontSize:11,color:'#6665a0',fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em',marginRight:4}}>Renk</span>
            {COLORS.map(c=>(
              <button key={c} onClick={()=>setColor(c)} style={{
                width:24,height:24,borderRadius:'50%',background:c,cursor:'pointer',
                border: color===c?'3px solid #fff':'3px solid transparent',
                outline: color===c?`2px solid ${c}`:'none',transition:'all 0.15s',
              }}/>
            ))}
          </div>

          {/* Title */}
          <input value={title} onChange={e=>setTitle(e.target.value)}
            placeholder="Başlık..."
            style={{...IS,fontSize:15,fontWeight:700,borderColor: color}}
          />

          {/* Category */}
          <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
            {CATEGORIES.map(cat=>(
              <Tag key={cat} color={color} active={category===cat} onClick={()=>setCat(cat)} small>
                {cat}
              </Tag>
            ))}
          </div>

          {/* Rich editor */}
          <div style={{borderRadius:10,overflow:'hidden',border:`1.5px solid ${color}55`}}>
            <RichToolbar onFormat={format}/>
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              data-placeholder="Notunuzu yazın... (biçimlendirme araçlarını kullanabilirsiniz)"
              style={{
                minHeight:160,padding:'12px 14px',outline:'none',
                background:'#181830',color:'#edeaf8',fontSize:14,lineHeight:1.7,
                fontFamily:"'DM Sans',sans-serif",
              }}
              onKeyDown={e=>{
                if(e.ctrlKey||e.metaKey){
                  if(e.key==='b'){e.preventDefault();format('bold');}
                  if(e.key==='i'){e.preventDefault();format('italic');}
                  if(e.key==='u'){e.preventDefault();format('underline');}
                }
              }}
            />
          </div>

          {/* Links */}
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            <span style={{fontSize:11,color:'#6665a0',fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em'}}>🔗 Linkler</span>
            <div style={{display:'flex',gap:8}}>
              <input value={linkIn}
                onChange={e=>{setLinkIn(e.target.value);setLinkErr(false);}}
                onKeyDown={e=>e.key==='Enter'&&addLink()}
                placeholder="https://ornek.com"
                style={{...IS,flex:1,borderColor:linkErr?'#e05c8a':'#2a2a4a'}}
              />
              <button onClick={addLink} style={{
                padding:'0 16px',borderRadius:10,
                background:`${color}20`,border:`1.5px solid ${color}`,
                color,fontWeight:700,fontSize:13,cursor:'pointer',whiteSpace:'nowrap',
              }}>Ekle</button>
            </div>
            {linkErr&&<span style={{fontSize:12,color:'#e05c8a'}}>Geçerli bir URL girin (örn: google.com)</span>}
            {links.length>0&&(
              <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                {links.map((l,i)=>(
                  <LinkChip key={i} url={l} onRemove={()=>setLinks(ls=>ls.filter((_,j)=>j!==i))}/>
                ))}
              </div>
            )}
          </div>

          {/* Author */}
          <div style={{display:'flex',alignItems:'center',gap:8}}>
            <Avatar name={currentUser} size={24}/>
            <span style={{color:'#6665a0',fontSize:12}}>
              Yazar: <b style={{color:'#b0afcc'}}>{currentUser}</b>
            </span>
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding:'16px 26px',borderTop:'1px solid #1a1a32',
          display:'flex',gap:10,justifyContent:'flex-end',
        }}>
          <button onClick={onClose} disabled={saving} style={{
            padding:'10px 20px',borderRadius:10,border:'1.5px solid #2a2a4a',
            background:'transparent',color:'#6665a0',fontWeight:600,fontSize:13,cursor:'pointer',
          }}>İptal</button>
          <button onClick={handleSave} disabled={!valid||saving} style={{
            padding:'10px 26px',borderRadius:10,border:'none',
            background: valid&&!saving ? color : '#2a2a4a',
            color: valid&&!saving ? '#0f0f24' : '#6665a0',
            fontWeight:800,fontSize:13,
            cursor: valid&&!saving ? 'pointer' : 'not-allowed',
            transition:'all 0.15s',minWidth:110,
          }}>
            {saving ? '⏳ Kaydediliyor…' : editNote ? '💾 Kaydet' : '✨ Not Ekle'}
          </button>
        </div>
      </div>

      <style>{`
        [contenteditable]:empty:before { content: attr(data-placeholder); color:#3a3a60; pointer-events:none; }
        [contenteditable] blockquote { border-left:3px solid #5aa8e0; padding:6px 12px; margin:6px 0; color:#8887a8; }
        [contenteditable] ul,[contenteditable] ol { padding-left:22px; }
        [contenteditable] hr { border:none; border-top:1px solid #2a2a4a; margin:10px 0; }
        [contenteditable] b,[contenteditable] strong { color:#edeaf8; }
      `}</style>
    </div>
  );
}

// ─── Note Card ────────────────────────────────────────────────────────────────
function NoteCard({ note, onEdit, onDelete, onPin, currentUser }) {
  const [hov,setHov]=useState(false);
  const [delConfirm,setDelConfirm]=useState(false);
  const canEdit = note.author===currentUser;

  return (
    <div
      onMouseEnter={()=>setHov(true)}
      onMouseLeave={()=>{setHov(false);setDelConfirm(false);}}
      style={{
        background:'#12122a',border:`1.5px solid ${hov?note.color:'#22223a'}`,
        borderRadius:18,padding:'20px 18px 14px',
        display:'flex',flexDirection:'column',gap:10,position:'relative',
        transition:'all 0.2s',
        transform:hov?'translateY(-3px)':'none',
        boxShadow:hov?`0 10px 36px ${note.color}28`:'0 2px 10px #00000040',
      }}
    >
      {/* Accent */}
      <div style={{position:'absolute',top:0,left:16,right:16,height:3,background:note.color,borderRadius:'0 0 5px 5px'}}/>
      {note.pinned&&<span style={{position:'absolute',top:11,right:12,fontSize:14}}>📌</span>}

      {/* Category */}
      <span style={{
        alignSelf:'flex-start',marginTop:4,
        background:`${note.color}20`,color:note.color,
        borderRadius:8,padding:'2px 10px',fontSize:10,fontWeight:800,
        letterSpacing:'0.07em',textTransform:'uppercase',
      }}>{note.category}</span>

      {/* Title */}
      <div style={{fontFamily:"'Fraunces',serif",fontSize:16,fontWeight:700,color:'#edeaf8',lineHeight:1.3}}>
        {note.title}
      </div>

      {/* Rich content */}
      <div
        dangerouslySetInnerHTML={{__html: note.content}}
        style={{fontSize:13,color:'#8887a8',lineHeight:1.65,flex:1,wordBreak:'break-word'}}
      />

      {/* Links */}
      {note.links?.length>0&&(
        <div style={{display:'flex',flexWrap:'wrap',gap:5}}>
          {note.links.map((l,i)=><LinkChip key={i} url={l}/>)}
        </div>
      )}

      {/* Footer */}
      <div style={{
        display:'flex',alignItems:'center',justifyContent:'space-between',
        marginTop:4,borderTop:'1px solid #1e1e36',paddingTop:10,
      }}>
        <div style={{display:'flex',alignItems:'center',gap:6}}>
          <Avatar name={note.author} size={20}/>
          <span style={{fontSize:11,color:'#6665a0',fontWeight:600}}>{note.author}</span>
          <span style={{fontSize:10,color:'#3a3a60'}}>· {timeAgo(note.created_at)}</span>
        </div>

        <div style={{
          display:'flex',gap:2,
          opacity:hov?1:0,transition:'opacity 0.15s',
        }}>
          <IconBtn icon="📌" label={note.pinned?'Sabitlemeyi kaldır':'Sabitle'} onClick={()=>onPin(note)} color="#f5c842"/>
          {canEdit&&<IconBtn icon="✏️" label="Düzenle" onClick={()=>onEdit(note)} color="#5aa8e0"/>}
          {canEdit&&!delConfirm&&(
            <IconBtn icon="🗑" label="Sil" onClick={()=>setDelConfirm(true)} color="#e05c8a" danger/>
          )}
          {canEdit&&delConfirm&&(
            <button onClick={()=>onDelete(note.id)} style={{
              padding:'4px 10px',borderRadius:8,border:'none',
              background:'#e05c8a',color:'#fff',fontSize:11,fontWeight:700,cursor:'pointer',
            }}>Evet, sil</button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Sync badge ───────────────────────────────────────────────────────────────
function SyncBadge({ status }) {
  const map={ live:{c:'#5dbf8e',l:'● Canlı'},loading:{c:'#f5c842',l:'◐ Yükleniyor'},error:{c:'#e05c8a',l:'● Hata'} };
  const s=map[status]||map.live;
  return (
    <span style={{
      display:'inline-flex',alignItems:'center',gap:5,fontSize:11,
      color:s.c,fontWeight:600,padding:'3px 10px',borderRadius:20,
      background:`${s.c}15`,border:`1px solid ${s.c}30`,
    }}>{s.l}</span>
  );
}

// ─── User Setup ───────────────────────────────────────────────────────────────
function UserSetup({ onDone }) {
  const [custom,setCustom]=useState('');
  return (
    <div style={{
      position:'fixed',inset:0,background:'#0a0a1e',
      display:'flex',alignItems:'center',justifyContent:'center',zIndex:200,
    }}>
      <div style={{
        background:'#12122a',border:'1.5px solid #2a2a4a',
        borderRadius:24,padding:36,width:'min(420px,94vw)',
        display:'flex',flexDirection:'column',gap:18,alignItems:'center',
        boxShadow:'0 24px 64px #000000aa',
      }}>
        <div style={{fontSize:40}}>📝</div>
        <div style={{fontFamily:"'Fraunces',serif",fontSize:24,fontWeight:700,color:'#edeaf8',textAlign:'center'}}>
          NoteBoard'a Hoş Geldiniz
        </div>
        <p style={{color:'#6665a0',fontSize:13,textAlign:'center',lineHeight:1.6}}>
          Bir kullanıcı adı seçin.<br/>
          Aynı URL'e giren <b style={{color:'#b0afcc'}}>herkes</b> notları anında görebilir.
        </p>
        <div style={{display:'flex',flexWrap:'wrap',gap:8,justifyContent:'center'}}>
          {PRESET_USERS.map(u=>(
            <button key={u} onClick={()=>onDone(u)} style={{
              padding:'8px 14px',borderRadius:10,border:'1.5px solid #2a2a4a',
              background:'transparent',color:'#b0b0cc',fontWeight:700,fontSize:13,
              cursor:'pointer',display:'flex',alignItems:'center',gap:7,transition:'all 0.15s',
            }}
              onMouseEnter={e=>{e.currentTarget.style.borderColor='#5aa8e0';e.currentTarget.style.color='#5aa8e0';}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor='#2a2a4a';e.currentTarget.style.color='#b0b0cc';}}
            ><Avatar name={u} size={22}/>{u}</button>
          ))}
        </div>
        <div style={{display:'flex',gap:8,width:'100%'}}>
          <input value={custom} onChange={e=>setCustom(e.target.value)}
            onKeyDown={e=>e.key==='Enter'&&custom.trim()&&onDone(custom.trim())}
            placeholder="Özel isim..."
            style={{
              flex:1,background:'#181830',border:'1.5px solid #2a2a4a',borderRadius:10,
              padding:'10px 13px',color:'#edeaf8',fontSize:13,fontFamily:'inherit',outline:'none',
            }}
          />
          <button onClick={()=>custom.trim()&&onDone(custom.trim())} style={{
            padding:'0 16px',borderRadius:10,background:'#5aa8e020',
            border:'1.5px solid #5aa8e0',color:'#5aa8e0',
            fontWeight:700,fontSize:13,cursor:'pointer',whiteSpace:'nowrap',
          }}>Giriş →</button>
        </div>
      </div>
    </div>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [user, setUser]       = useState(null);
  const [notes,setNotes]      = useState([]);
  const [status,setStatus]    = useState('loading');
  const [search,setSearch]    = useState('');
  const [filterCat,setFCat]   = useState('Tümü');
  const [filterUser,setFUser] = useState('Tümü');
  const [sortBy,setSortBy]    = useState('date');
  const [modalOpen,setModal]  = useState(false);
  const [editNote,setEdit]    = useState(null);
  const [saving,setSaving]    = useState(false);
  const [toast,setToast]      = useState(null);

  const showToast = (msg,ok=true)=>{
    setToast({msg,ok});
    setTimeout(()=>setToast(null),2800);
  };

  // ── Fetch all notes ─────────────────────────────────────────────────────────
  const fetchNotes = useCallback(async()=>{
    if(!supabase){ setStatus('error'); return; }
    setStatus('loading');
    const {data,error} = await supabase.from('notes').select('*').order('pinned',{ascending:false}).order('created_at',{ascending:false});
    if(error){ setStatus('error'); return; }
    setNotes(data||[]);
    setStatus('live');
  },[]);

  // ── Initial load ────────────────────────────────────────────────────────────
  useEffect(()=>{ if(user) fetchNotes(); },[user,fetchNotes]);

  // ── Realtime subscription ───────────────────────────────────────────────────
  useEffect(()=>{
    if(!supabaseConfigured||!supabase||!user) return;
    const channel = supabase
      .channel('notes_realtime')
      .on('postgres_changes',{event:'*',schema:'public',table:'notes'}, ()=>fetchNotes())
      .subscribe();
    return ()=>{ supabase.removeChannel(channel); };
  },[user,fetchNotes]);

  // ── Save (insert or update) ─────────────────────────────────────────────────
  const handleSave = async({title,content,category,color,links})=>{
    if(!supabase)return;
    setSaving(true);
    if(editNote){
      const {error} = await supabase.from('notes').update({
        title,content,category,color,links,author:user,
        updated_at:new Date().toISOString(),
      }).eq('id',editNote.id);
      if(error){ showToast('Kayıt hatası: '+error.message,false); }
      else { showToast('Not güncellendi ✓'); }
    } else {
      const {error} = await supabase.from('notes').insert({
        title,content,category,color,links,author:user,pinned:false,
      });
      if(error){ showToast('Ekleme hatası: '+error.message,false); }
      else { showToast('Not eklendi ✓'); }
    }
    setSaving(false);
    setModal(false);
    setEdit(null);
  };

  const handleDelete = async(id)=>{
    if(!supabase)return;
    const {error} = await supabase.from('notes').delete().eq('id',id);
    if(error) showToast('Silme hatası',false);
    else showToast('Not silindi');
  };

  const handlePin = async(note)=>{
    if(!supabase)return;
    await supabase.from('notes').update({pinned:!note.pinned}).eq('id',note.id);
  };

  // ── Filter & sort ───────────────────────────────────────────────────────────
  const allUsers = [...new Set(notes.map(n=>n.author))];
  const filtered = notes
    .filter(n=>filterCat==='Tümü'||n.category===filterCat)
    .filter(n=>filterUser==='Tümü'||n.author===filterUser)
    .filter(n=>!search||n.title.toLowerCase().includes(search.toLowerCase())||
                (n.content||'').toLowerCase().includes(search.toLowerCase()))
    .sort((a,b)=>{
      if(a.pinned!==b.pinned) return b.pinned-a.pinned;
      return sortBy==='title'
        ? a.title.localeCompare(b.title)
        : new Date(b.created_at)-new Date(a.created_at);
    });

  // ── Render ──────────────────────────────────────────────────────────────────
  if(!supabaseConfigured||!supabase){
    return (
      <div style={{
        minHeight:'100vh',background:'#0a0a1e',
        fontFamily:"'DM Sans','Segoe UI',sans-serif",
        color:'#edeaf8',display:'flex',alignItems:'center',justifyContent:'center',
        padding:24,textAlign:'center',
      }}>
        <div style={{maxWidth:420,lineHeight:1.7}}>
          <div style={{fontSize:42,marginBottom:12}}>⚙️</div>
          <div style={{fontFamily:"'Fraunces',serif",fontSize:22,fontWeight:700,marginBottom:10}}>
            Supabase bağlantı bilgisi yok
          </div>
          <p style={{fontSize:14,color:'#8887a8',marginBottom:18}}>
            Netlify{' '}
            <b style={{color:'#b0afcc'}}>Environment variables</b> bölümüne şunları ekleyin
            (isimler tam olarak böyle olmalı):
          </p>
          <div style={{
            background:'#12122a',border:'1px solid #2a2a4a',borderRadius:12,
            padding:'14px 16px',textAlign:'left',fontFamily:'monospace',fontSize:12,color:'#8ab4f8',
          }}>
            REACT_APP_SUPABASE_URL<br />
            REACT_APP_SUPABASE_ANON_KEY
          </div>
          <p style={{fontSize:13,color:'#6665a0',marginTop:18}}>
            Kaydettikten sonra Deploys → <b style={{color:'#b0afcc'}}>Trigger deploy</b>
            {' '}(Clear cache ile) çalıştırın — değişkenler <b>sadece yeni build</b> sırasında uygulanır.
          </p>
        </div>
      </div>
    );
  }

  if(!user) return <UserSetup onDone={setUser}/>;

  return (
    <div style={{minHeight:'100vh',background:'#0a0a1e',fontFamily:"'DM Sans','Segoe UI',sans-serif",color:'#edeaf8'}}>

      {/* Toast */}
      {toast&&(
        <div style={{
          position:'fixed',bottom:24,right:24,zIndex:999,
          background: toast.ok?'#5dbf8e':'#e05c8a',
          color:'#0a0a1e',fontWeight:700,fontSize:13,
          padding:'12px 22px',borderRadius:12,
          boxShadow:'0 8px 28px #00000066',
          animation:'slideIn 0.25s ease',
        }}>{toast.msg}</div>
      )}

      {/* HEADER */}
      <header style={{
        background:'#0a0a1eee',backdropFilter:'blur(12px)',
        borderBottom:'1px solid #1a1a32',position:'sticky',top:0,zIndex:50,padding:'0 24px',
      }}>
        <div style={{maxWidth:1140,margin:'0 auto',height:62,display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}>
          {/* Logo */}
          <div style={{display:'flex',alignItems:'center',gap:10,flexShrink:0}}>
            <div style={{
              width:34,height:34,borderRadius:10,fontSize:17,
              background:'linear-gradient(135deg,#5aa8e0,#a87de0)',
              display:'flex',alignItems:'center',justifyContent:'center',
            }}>📝</div>
            <div>
              <div style={{fontFamily:"'Fraunces',serif",fontSize:18,fontWeight:900,lineHeight:1}}>NoteBoard</div>
              <div style={{fontSize:9,color:'#3a3a60',fontWeight:700,letterSpacing:'0.08em'}}>CANLI · PAYLAŞIMLI</div>
            </div>
          </div>

          {/* Center */}
          <SyncBadge status={status}/>

          {/* User */}
          <div style={{display:'flex',alignItems:'center',gap:8,flexShrink:0}}>
            <Avatar name={user} size={28}/>
            <span style={{fontSize:13,fontWeight:700,color:'#b0afcc'}}>{user}</span>
            <button onClick={()=>setUser(null)} style={{
              background:'none',border:'1px solid #2a2a4a',borderRadius:8,
              color:'#6665a0',fontSize:11,padding:'4px 10px',cursor:'pointer',
            }}>Değiştir</button>
          </div>
        </div>
      </header>

      <main style={{maxWidth:1140,margin:'0 auto',padding:'24px 20px'}}>

        {/* Stats */}
        <div style={{display:'flex',gap:12,marginBottom:24,flexWrap:'wrap'}}>
          {[
            {icon:'📄',val:notes.length,label:'Toplam Not'},
            {icon:'📌',val:notes.filter(n=>n.pinned).length,label:'Sabitlenmiş'},
            {icon:'🔗',val:notes.reduce((s,n)=>s+(n.links?.length||0),0),label:'Link'},
            {icon:'👥',val:allUsers.length,label:'Katılımcı'},
          ].map(s=>(
            <div key={s.label} style={{
              background:'#12122a',border:'1px solid #1e1e38',
              borderRadius:14,padding:'12px 18px',flex:'1 1 110px',
              display:'flex',alignItems:'center',gap:10,
            }}>
              <span style={{fontSize:20}}>{s.icon}</span>
              <div>
                <div style={{fontSize:22,fontWeight:800,lineHeight:1}}>{s.val}</div>
                <div style={{fontSize:10,color:'#3a3a60',fontWeight:600}}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Toolbar */}
        <div style={{display:'flex',gap:10,marginBottom:20,flexWrap:'wrap',alignItems:'center'}}>
          <input value={search} onChange={e=>setSearch(e.target.value)}
            placeholder="🔍  Notlarda ara…"
            style={{
              flex:'1 1 180px',maxWidth:280,
              background:'#12122a',border:'1.5px solid #2a2a4a',
              borderRadius:10,padding:'9px 13px',color:'#edeaf8',
              fontSize:13.5,fontFamily:'inherit',outline:'none',
            }}
          />

          <div style={{display:'flex',gap:5,flexWrap:'wrap'}}>
            {['Tümü',...CATEGORIES].map(c=>(
              <Tag key={c} color="#5aa8e0" active={filterCat===c} onClick={()=>setFCat(c)} small>{c}</Tag>
            ))}
          </div>

          <select value={filterUser} onChange={e=>setFUser(e.target.value)} style={{
            background:'#12122a',border:'1.5px solid #2a2a4a',borderRadius:10,
            padding:'8px 12px',color:'#edeaf8',fontSize:13,fontFamily:'inherit',outline:'none',
          }}>
            <option value="Tümü">Tüm Yazarlar</option>
            {allUsers.map(u=><option key={u} value={u}>{u}</option>)}
          </select>

          <select value={sortBy} onChange={e=>setSortBy(e.target.value)} style={{
            background:'#12122a',border:'1.5px solid #2a2a4a',borderRadius:10,
            padding:'8px 12px',color:'#edeaf8',fontSize:13,fontFamily:'inherit',outline:'none',
          }}>
            <option value="date">Tarihe Göre</option>
            <option value="title">Başlığa Göre</option>
          </select>

          <button onClick={()=>{setEdit(null);setModal(true);}} style={{
            padding:'9px 20px',borderRadius:11,border:'none',flexShrink:0,
            background:'linear-gradient(135deg,#5aa8e0,#a87de0)',
            color:'#fff',fontWeight:800,fontSize:13,cursor:'pointer',
            boxShadow:'0 4px 18px #5aa8e040',whiteSpace:'nowrap',
          }}>+ Yeni Not</button>
        </div>

        {/* Grid */}
        {status==='loading'&&notes.length===0 ? (
          <div style={{textAlign:'center',padding:'60px 20px',color:'#3a3a60'}}>
            <div style={{fontSize:32,marginBottom:12}}>⏳</div>
            <div>Supabase'den notlar yükleniyor…</div>
          </div>
        ) : status==='error' ? (
          <div style={{textAlign:'center',padding:'60px 20px',color:'#e05c8a'}}>
            <div style={{fontSize:32,marginBottom:12}}>⚠️</div>
            <div style={{fontWeight:700,marginBottom:8}}>Supabase bağlantı hatası</div>
            <div style={{fontSize:13,color:'#6665a0'}}>.env dosyandaki URL ve ANON KEY'i kontrol et</div>
            <button onClick={fetchNotes} style={{
              marginTop:16,padding:'8px 20px',borderRadius:10,
              background:'#5aa8e020',border:'1.5px solid #5aa8e0',
              color:'#5aa8e0',fontWeight:700,fontSize:13,cursor:'pointer',
            }}>Tekrar Dene</button>
          </div>
        ) : filtered.length===0 ? (
          <div style={{textAlign:'center',padding:'60px 20px',color:'#3a3a60'}}>
            <div style={{fontSize:40,marginBottom:12}}>📭</div>
            <div style={{fontSize:16,fontWeight:700}}>Not bulunamadı</div>
            <div style={{fontSize:13,marginTop:6}}>Kriterleri değiştirin veya yeni not ekleyin.</div>
          </div>
        ) : (
          <div style={{
            display:'grid',
            gridTemplateColumns:'repeat(auto-fill,minmax(290px,1fr))',
            gap:16,
          }}>
            {filtered.map(note=>(
              <NoteCard key={note.id} note={note}
                onEdit={n=>{setEdit(n);setModal(true);}}
                onDelete={handleDelete}
                onPin={handlePin}
                currentUser={user}
              />
            ))}
          </div>
        )}

        {/* Info box */}
        <div style={{
          marginTop:32,padding:'14px 18px',borderRadius:14,
          background:'#12122a',border:'1px solid #1e1e38',
          display:'flex',gap:10,alignItems:'flex-start',flexWrap:'wrap',
        }}>
          <span style={{fontSize:16}}>💡</span>
          <div style={{fontSize:12,color:'#4a4a70',lineHeight:1.7}}>
            <b style={{color:'#6665a0'}}>Nasıl çalışır?</b> — Bu uygulama <b style={{color:'#8ab4f8'}}>Supabase</b> realtime database kullanır.
            Sayfayı yenilemenize gerek yok; biri not ekler/düzenlerse <b style={{color:'#8ab4f8'}}>anında</b> görürsünüz.
            Yalnızca <b style={{color:'#8ab4f8'}}>kendi notlarınızı</b> düzenleyip silebilirsiniz.
          </div>
        </div>
      </main>

      <NoteModal open={modalOpen}
        onClose={()=>{setModal(false);setEdit(null);}}
        onSave={handleSave}
        editNote={editNote}
        currentUser={user}
        saving={saving}
      />

      <style>{`
        @keyframes slideIn { from{transform:translateY(20px);opacity:0} to{transform:translateY(0);opacity:1} }
        select option { background:#12122a; }
      `}</style>
    </div>
  );
}
