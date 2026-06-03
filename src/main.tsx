import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './pdf/setupPdfWorker'
import 'pdfjs-dist/legacy/web/pdf_viewer.css'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
