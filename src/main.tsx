import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

const root = createRoot(document.getElementById('root')!);
if (!globalThis.crypto?.subtle) {
  root.render(<p style={{ padding: 24 }}>This app needs a secure context (HTTPS or localhost) for WebCrypto.</p>);
} else {
  root.render(<StrictMode><App /></StrictMode>);
}
