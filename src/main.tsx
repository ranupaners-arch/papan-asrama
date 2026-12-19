import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { KonfirmasiProvider } from './components/Konfirmasi'
import { ToastProvider } from './components/Toast'
import { Gerbang } from './features/Masuk'
import { RemoteBoardProvider } from './lib/remote'
import { SesiProvider } from './lib/sesi'
import { MODE_ASLI } from './lib/supabase'
import { BoardProvider } from './lib/store'
import './styles/tokens.css'
import './styles/motion.css'
import './styles/base.css'
import './styles/komponen.css'
import './styles/fitur.css'
import './styles/baru.css'
import './styles/shell.css'
import './styles/masuk.css'
import './styles/foto.css'
import './styles/kelola.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SesiProvider>
      <Gerbang>
        <ToastProvider>
          {MODE_ASLI ? (
            <RemoteBoardProvider>
              <KonfirmasiProvider>
                <App />
              </KonfirmasiProvider>
            </RemoteBoardProvider>
          ) : (
            <BoardProvider>
              <KonfirmasiProvider>
                <App />
              </KonfirmasiProvider>
            </BoardProvider>
          )}
        </ToastProvider>
      </Gerbang>
    </SesiProvider>
  </StrictMode>,
)
