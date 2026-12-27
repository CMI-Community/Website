import { createRoot } from 'react-dom/client'
import './global.css'
import './components/minimal-tiptap/styles/index.css'
import './studio.css'
import App from './App'
import { Toaster } from 'sonner'
import { TooltipProvider } from './components/ui/tooltip'
createRoot(document.getElementById('root')!).render(
  <TooltipProvider delayDuration={250}>
    <App />
    <Toaster duration={2500} position="bottom-center" richColors closeButton />
  </TooltipProvider>
)
