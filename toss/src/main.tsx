import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '../../src/styles.css';
import './toss.css';
import App from '../../src/App';
import { setupToss } from './toss';

setupToss();
// intoss://ceo365/calculators/... 처럼 경로로 들어오면 해당 화면을 연다
const { pathname, search, hash } = window.location;
if (!hash && pathname !== '/' && !pathname.endsWith('.html')) window.history.replaceState(null, '', `/#${pathname}${search}`);

createRoot(document.getElementById('root')!).render(<StrictMode><HashRouter><App /></HashRouter></StrictMode>);
