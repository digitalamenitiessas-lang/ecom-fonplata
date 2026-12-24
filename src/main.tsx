import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './estilos.css'
import App from './App'
import { iniciarApp } from './dispositivo'

iniciarApp()
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
