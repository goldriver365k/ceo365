import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './styles.css';
import App from './App';
import { initPlatform, isToss } from './platform';
import autoUpdate from './lib/autoUpdate';

void initPlatform();
const Router = isToss ? HashRouter : BrowserRouter;
autoUpdate();

createRoot(document.getElementById('root')!).render(<StrictMode><Router><App /></Router></StrictMode>);
