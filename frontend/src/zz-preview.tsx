import './index.css'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Body3D from '@/components/training/Body3D'
const q = new URLSearchParams(location.search)
const palette = (q.get('p') ?? 'heat') as 'heat' | 'anatomy'
const colors = { chest: '#cf5a4c', triceps: '#e08a4f', frontDelts: '#d9b85a', quadriceps: '#9fb865', lats: '#cf5a4c', biceps: '#5aa877', calves: '#5aa877', glutes: '#e08a4f' }
const side = q.get('side') === 'back' ? 'back' : 'front'
function App() {
  const [at, setAt] = useState(0)
  useEffect(() => { const t = setTimeout(() => setAt(1), 1800); return () => clearTimeout(t) }, [])
  return <Body3D colors={colors} selected={null} onSelect={() => {}} facing={{ side, at }} palette={palette} />
}
createRoot(document.getElementById('root')!).render(<App />)
