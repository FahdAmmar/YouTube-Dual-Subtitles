import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { initI18n } from './lib/i18n/runtime'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Root element #root not found in index.html')
}

// The page's lang/dir and the messages of the chosen interface language must be ready before anything is drawn
void initI18n().then(() => {
  createRoot(rootElement).render(<App />)
})
