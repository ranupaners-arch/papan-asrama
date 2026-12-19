import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { KonfirmasiProvider } from './components/Konfirmasi'
import { ToastProvider } from './components/Toast'
import { BoardProvider } from './lib/store'
import './styles/tokens.css'
import './styles/motion.css'
import './styles/base.css'
import './styles/komponen.css'
import './styles/fitur.css'
import './styles/baru.css'
import './styles/shell.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BoardProvider>
      <ToastProvider>
        <KonfirmasiProvider>
          <App />
        </KonfirmasiProvider>
      </ToastProvider>
    </BoardProvider>
  </StrictMode>,
)
