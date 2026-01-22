import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signOut
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  orderBy, 
  Timestamp 
} from 'firebase/firestore';
import { 
  Plus, Calendar, Clock, CheckCircle2, Circle, 
  Trash2, Edit2, X, ChevronDown, ChevronUp, ListTodo,
  Flame, Coffee, ClipboardList, ArrowRight, FolderOpen,
  LogOut, UserCircle
} from 'lucide-react';

// ------------------------------------------------------------------
// CONFIGURACIÓN DE FIREBASE (Tus llaves)
// ------------------------------------------------------------------
const firebaseConfig = {
  apiKey: "AIzaSyD70W5NjFGs9SK5CHMFGpEnSoqRABP9cfk",
  authDomain: "mi-agenda-personal-62822.firebaseapp.com",
  projectId: "mi-agenda-personal-62822",
  storageBucket: "mi-agenda-personal-62822.firebasestorage.app",
  messagingSenderId: "713193546644",
  appId: "1:713193546644:web:e363023bb09db8f047e581"
};
// ------------------------------------------------------------------

// Inicializar Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export default function App() {
  const [user, setUser] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentTask, setCurrentTask] = useState(null);
  
  // Tabs
  const [activeTab, setActiveTab] = useState('high'); 
  const [showCompletedInTabs, setShowCompletedInTabs] = useState(false);

  // Auth: Intentar mantener sesión o entrar anónimo si no hay nadie
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      // Si no hay usuario, entramos como anónimo por defecto para que la app funcione
      if (!currentUser) {
        signInAnonymously(auth).catch(err => console.error("Error anónimo:", err));
      }
    });
    return () => unsubscribe();
  }, []);

  // Función para entrar con Google
  const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error(error);
      alert("Error al iniciar sesión: " + error.message);
    }
  };

  // Función para salir (y volver a anónimo)
  const handleLogout = async () => {
    await signOut(auth);
    window.location.reload(); // Recargar para limpiar estado
  };

  // Cargar Datos
  useEffect(() => {
    if (!user) { setLoading(false); return; }
    
    setLoading(true);
    // IMPORTANTE: Ahora guardamos en la carpeta del UID del usuario (sea Google o Anónimo)
    const q = query(collection(db, 'users', user.uid, 'tasks'));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const loaded = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      loaded.sort((a, b) => (a.dueDate?.seconds || 0) - (b.dueDate?.seconds || 0));
      setTasks(loaded);
      setLoading(false);
    }, (err) => {
      console.error(err);
      if (err.code === 'permission-denied') {
          setErrorMsg("Error de permisos. Verifica las reglas en Firebase Console.");
      } else {
          setErrorMsg("Error cargando tareas: " + err.message);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  // Acciones (Guardar, Borrar, etc) - Igual que antes
  const handleSave = async (data) => {
    if (!user) return;
    try {
      const col = collection(db, 'users', user.uid, 'tasks');
      if (currentTask) {
        await updateDoc(doc(col, currentTask.id), { ...data, updatedAt: Timestamp.now() });
      } else {
        await addDoc(col, { ...data, isCompleted: false, createdAt: Timestamp.now(), subtasks: data.subtasks || [] });
      }
      setIsModalOpen(false); setCurrentTask(null);
    } catch (e) { alert("Error al guardar: " + e.message); }
  };

  const handleDelete = async (id) => {
    if (window.confirm('¿Eliminar tarea?')) await deleteDoc(doc(db, 'users', user.uid, 'tasks', id));
  };

  const toggleStatus = async (task) => {
    await updateDoc(doc(db, 'users', user.uid, 'tasks', task.id), { isCompleted: !task.isCompleted });
  };

  const movePriority = async (task, newPrio) => {
    await updateDoc(doc(db, 'users', user.uid, 'tasks', task.id), { priority: newPrio });
  };

  // Filtrado
  const filtered = tasks.filter(t => {
    if (activeTab === 'completed') return t.isCompleted;
    const match = (t.priority || 'medium') === activeTab;
    return showCompletedInTabs ? match : match && !t.isCompleted;
  });

  const getCount = (prio) => {
    if (prio === 'completed') return tasks.filter(t => t.isCompleted).length;
    return tasks.filter(t => (t.priority || 'medium') === prio && !t.isCompleted).length;
  };

  // --- Renderizado ---
  if (errorMsg) return <div className="p-10 text-center text-red-500">{errorMsg}</div>;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 font-sans" style={{fontFamily: 'system-ui, sans-serif'}}>
      
      {/* Header Mejorado con Login */}
      <header className="bg-slate-900 text-white p-3 sticky top-0 z-20 shadow-md">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <FolderOpen size={24} className="text-indigo-400" />
            <h1 className="font-bold text-lg hidden sm:block">Mi Agenda</h1>
          </div>
          
          <div className="flex items-center gap-3">
            {/* Botón de Perfil / Login */}
            {user && !user.isAnonymous ? (
              <div className="flex items-center gap-2 bg-slate-800 rounded-full pr-3 pl-1 py-1">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="User" className="w-6 h-6 rounded-full" />
                ) : (
                  <UserCircle size={24} className="text-slate-400" />
                )}
                <span className="text-xs font-medium max-w-[80px] truncate">{user.displayName || 'Usuario'}</span>
                <button onClick={handleLogout} title="Cerrar sesión" className="ml-1 text-slate-400 hover:text-red-400">
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <button 
                onClick={loginWithGoogle}
                className="bg-white text-slate-900 px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 hover:bg-indigo-50 transition-colors"
              >
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-4 h-4" alt="G" />
                Sincronizar
              </button>
            )}

            <button 
              onClick={() => { setCurrentTask(null); setIsModalOpen(true); }} 
              className="bg-indigo-600 px-3 py-1.5 rounded-full text-sm font-bold flex gap-1 items-center shadow-lg hover:bg-indigo-500 transition-colors"
            >
              <Plus size={18}/> <span className="hidden sm:inline">Nueva</span>
            </button>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-white border-b sticky top-[56px] z-10 overflow-x-auto">
        <div className="max-w-4xl mx-auto px-2 flex gap-1 pt-2">
          <FolderTab id="high" label="Urgente" icon={<Flame size={16}/>} active={activeTab==='high'} count={getCount('high')} color="text-red-600 border-red-500 bg-red-50" onClick={()=>setActiveTab('high')} />
          <FolderTab id="medium" label="Normal" icon={<ClipboardList size={16}/>} active={activeTab==='medium'} count={getCount('medium')} color="text-blue-600 border-blue-500 bg-blue-50" onClick={()=>setActiveTab('medium')} />
          <FolderTab id="low" label="Espera" icon={<Coffee size={16}/>} active={activeTab==='low'} count={getCount('low')} color="text-slate-500 border-slate-400 bg-slate-50" onClick={()=>setActiveTab('low')} />
          <div className="w-px bg-slate-200 mx-1 h-6 self-end mb-2"></div>
          <FolderTab id="completed" label="Historial" icon={<CheckCircle2 size={16}/>} active={activeTab==='completed'} count={getCount('completed')} color="text-green-600 border-green-500 bg-green-50" onClick={()=>setActiveTab('completed')} />
        </div>
      </div>

      {/* Alerta si es anónimo */}
      {user && user.isAnonymous && tasks.length > 0 && (
        <div className="bg-yellow-50 text-yellow-800 text-xs p-2 text-center border-b border-yellow-100">
          ⚠️ Estás en modo invitado. <button onClick={loginWithGoogle} className="underline font-bold">Inicia sesión con Google</button> para no perder tus datos.
        </div>
      )}

      {/* Content */}
      <main className="max-w-4xl mx-auto p-4 pb-20">
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-bold text-slate-700 text-sm sm:text-base">
             {activeTab === 'high' ? '🔥 Prioridad Alta' : activeTab === 'medium' ? '📝 Tareas Normales' : activeTab === 'low' ? '☕ Puede Esperar' : '✅ Completadas'}
          </h2>
          {activeTab !== 'completed' && (
            <label className="text-xs flex items-center gap-1 cursor-pointer select-none text-slate-500">
              <input type="checkbox" checked={showCompletedInTabs} onChange={e=>setShowCompletedInTabs(e.target.checked)} /> Ver completadas
            </label>
          )}
        </div>

        {loading ? <div className="text-center py-10 opacity-50">Cargando...</div> : 
         filtered.length === 0 ? <div className="text-center py-10 opacity-50 border-2 border-dashed rounded-xl">Carpeta vacía</div> : 
         <div className="grid gap-3 md:grid-cols-2">
           {filtered.map(t => (
             <InteractiveTaskCard 
               key={t.id} task={t} 
               onDelete={()=>handleDelete(t.id)} 
               onEdit={()=>{setCurrentTask(t); setIsModalOpen(true);}}
               onToggle={()=>toggleStatus(t)}
               onMove={(p)=>movePriority(t,p)}
               userId={user.uid} db={db}
             />
           ))}
         </div>
        }
      </main>

      {isModalOpen && <TaskFormModal isOpen={isModalOpen} onClose={()=>setIsModalOpen(false)} initialData={currentTask} onSave={handleSave} />}
    </div>
  );
}

// --- Componentes Auxiliares ---
function FolderTab({ label, icon, active, count, color, onClick }) {
  return (
    <button onClick={onClick} className={`
      flex items-center gap-1.5 px-3 py-2 rounded-t-lg border-t border-l border-r text-sm font-medium transition-all min-w-[90px] justify-center flex-shrink-0
      ${active ? `bg-white ${color} translate-y-[1px] z-10` : 'bg-slate-50 border-transparent text-slate-400 hover:bg-slate-100'}
    `}>
      {icon} <span className="hidden sm:inline">{label}</span> {count>0 && <span className="text-[10px] bg-slate-200 px-1.5 rounded-full text-slate-600">{count}</span>}
    </button>
  );
}

function InteractiveTaskCard({ task, onDelete, onEdit, onToggle, onMove, userId, db }) {
  const [expanded, setExpanded] = useState(false);
  const borders = { high: 'border-l-red-500', medium: 'border-l-blue-500', low: 'border-l-slate-400' };
  const borderClass = borders[task.priority || 'medium'];
  
  const toggleSub = async (idx) => {
    const subs = [...task.subtasks]; subs[idx].completed = !subs[idx].completed;
    await updateDoc(doc(db, 'users', userId, 'tasks', task.id), { subtasks: subs });
  };

  const dateStr = (ts) => ts ? new Date(ts.seconds*1000).toLocaleDateString() : '';

  return (
    <div className={`bg-white rounded-lg shadow-sm border border-slate-100 overflow-hidden group ${task.isCompleted ? 'opacity-70' : ''}`}>
      <div className={`flex p-3 gap-3 border-l-4 ${task.isCompleted ? 'border-l-green-400' : borderClass}`}>
        <button onClick={onToggle} className={`mt-1 ${task.isCompleted ? 'text-green-500' : 'text-slate-300'}`}>
          {task.isCompleted ? <CheckCircle2 /> : <Circle />}
        </button>
        <div className="flex-1 min-w-0">
          <h3 className={`font-bold leading-tight ${task.isCompleted ? 'line-through text-slate-400' : 'text-slate-800'}`}>{task.title}</h3>
          <div className="flex gap-2 mt-1">
             {task.dueDate && <span className="text-[10px] bg-slate-100 px-1.5 rounded text-slate-500 flex items-center gap-1"><Clock size={10}/> {dateStr(task.dueDate)}</span>}
          </div>
          {task.description && <p className="text-xs text-slate-500 mt-1 line-clamp-1">{task.description}</p>}
        </div>
        <div className="flex flex-col gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          <button onClick={onEdit} className="text-slate-300 hover:text-blue-500"><Edit2 size={16}/></button>
          <button onClick={onDelete} className="text-slate-300 hover:text-red-500"><Trash2 size={16}/></button>
        </div>
      </div>
      
      <div className="bg-slate-50 px-3 py-1 flex justify-between items-center">
         <div className="flex gap-1">
            {!task.isCompleted && task.priority !== 'high' && <button onClick={()=>onMove('high')} title="Urgente" className="p-1 hover:bg-red-100 text-slate-400 hover:text-red-500 rounded"><Flame size={12}/></button>}
            {!task.isCompleted && (task.priority||'medium') !== 'medium' && <button onClick={()=>onMove('medium')} title="Normal" className="p-1 hover:bg-blue-100 text-slate-400 hover:text-blue-500 rounded"><ClipboardList size={12}/></button>}
            {!task.isCompleted && task.priority !== 'low' && <button onClick={()=>onMove('low')} title="Espera" className="p-1 hover:bg-slate-200 text-slate-400 hover:text-slate-600 rounded"><Coffee size={12}/></button>}
         </div>
         <button onClick={()=>setExpanded(!expanded)} className="text-xs text-slate-400 flex items-center gap-1 p-1">
           {expanded ? 'Menos' : 'Detalles'} {expanded ? <ChevronUp size={12}/> : <ChevronDown size={12}/>}
         </button>
      </div>

      {expanded && (
        <div className="p-3 border-t text-sm bg-slate-50/50">
           {task.processNotes && (
             <div className="mb-2 bg-yellow-50 p-2 rounded border border-yellow-100 text-slate-700 text-xs whitespace-pre-wrap">
               <strong>Bitácora:</strong><br/>{task.processNotes}
             </div>
           )}
           {task.subtasks?.map((s,i) => (
             <div key={i} onClick={()=>toggleSub(i)} className="flex gap-2 items-center py-1 cursor-pointer hover:bg-slate-100 rounded px-1">
               {s.completed ? <CheckCircle2 size={12} className="text-green-500"/> : <Circle size={12} className="text-slate-300"/>}
               <span className={s.completed ? 'line-through text-slate-400' : ''}>{s.text}</span>
             </div>
           ))}
        </div>
      )}
    </div>
  );
}

function TaskFormModal({ isOpen, onClose, initialData, onSave }) {
  const [data, setData] = useState({ title:'', description:'', processNotes:'', priority:'medium', startDate:'', dueDate:'', subtasks:[] });
  const [newSub, setNewSub] = useState('');

  useEffect(() => {
    if (initialData) {
      const fmt = (d) => d ? new Date(d.seconds*1000).toISOString().split('T')[0] : '';
      setData({ ...initialData, startDate: fmt(initialData.startDate), dueDate: fmt(initialData.dueDate), subtasks: initialData.subtasks||[] });
    }
  }, [initialData]);

  const save = (e) => {
    e.preventDefault();
    const d = (s) => s ? Timestamp.fromDate(new Date(s+'T12:00:00')) : null;
    onSave({ ...data, startDate: d(data.startDate), dueDate: d(data.dueDate) });
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        <div className="p-4 border-b font-bold flex justify-between bg-slate-50">
          <span>{initialData ? 'Editar Tarea' : 'Nueva Tarea'}</span>
          <button onClick={onClose}><X/></button>
        </div>
        <div className="p-4 overflow-y-auto">
          <form id="f" onSubmit={save} className="space-y-3">
            <input className="w-full border p-2 rounded" placeholder="Título" value={data.title} onChange={e=>setData({...data, title:e.target.value})} required autoFocus/>
            <div className="flex gap-2">
              <select className="border p-2 rounded flex-1" value={data.priority} onChange={e=>setData({...data, priority:e.target.value})}>
                <option value="high">🔥 Urgente</option>
                <option value="medium">📝 Normal</option>
                <option value="low">☕ Espera</option>
              </select>
              <input type="date" className="border p-2 rounded flex-1" value={data.dueDate} onChange={e=>setData({...data, dueDate:e.target.value})} />
            </div>
            <textarea className="w-full border p-2 rounded" placeholder="Descripción..." rows="2" value={data.description} onChange={e=>setData({...data, description:e.target.value})} />
            <textarea className="w-full border p-2 rounded bg-indigo-50" placeholder="Bitácora / Proceso..." rows="2" value={data.processNotes} onChange={e=>setData({...data, processNotes:e.target.value})} />
            
            <div className="border-t pt-2">
               <div className="flex gap-2 mb-2">
                 <input className="border p-1 rounded flex-1 text-sm" placeholder="Nuevo paso..." value={newSub} onChange={e=>setNewSub(e.target.value)} />
                 <button type="button" onClick={()=>{if(newSub.trim()){setData(p=>({...p, subtasks:[...p.subtasks,{text:newSub,completed:false}]}));setNewSub('');}}} className="bg-slate-200 px-3 rounded">+</button>
               </div>
               <div className="space-y-1">
                 {data.subtasks.map((s,i)=>(
                   <div key={i} className="flex justify-between bg-slate-50 p-1 text-sm rounded">
                     <span>{s.text}</span>
                     <button type="button" onClick={()=>setData(p=>({...p, subtasks:p.subtasks.filter((_,x)=>x!==i)}))} className="text-red-400">x</button>
                   </div>
                 ))}
               </div>
            </div>
          </form>
        </div>
        <div className="p-3 border-t bg-slate-50 flex gap-2">
           <button onClick={onClose} className="flex-1 border p-2 rounded">Cancelar</button>
           <button type="submit" form="f" className="flex-1 bg-indigo-600 text-white p-2 rounded font-bold">Guardar</button>
        </div>
      </div>
    </div>
  );
}