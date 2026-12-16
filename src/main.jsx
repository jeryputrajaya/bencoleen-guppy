import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App.jsx';
import './index.css';
// HashRouter: alamat berbentuk /#/admin/batch, cocok untuk GitHub Pages (tanpa pengaturan server).
ReactDOM.createRoot(document.getElementById('root')).render(
  <HashRouter>
    <App />
  </HashRouter>,
);
