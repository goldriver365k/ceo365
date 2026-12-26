import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import CalculatorPage from './pages/CalculatorPage';
import Glossary from './pages/Glossary';
import Home from './pages/Home';
import Ingredients from './pages/Ingredients';
import Menus from './pages/Menus';
import { Settings, Standards, Support } from './pages/Info';
import { AllCalculators, CategoryPage, Favorites, HistoryPage } from './pages/Lists';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="calculators" element={<AllCalculators />} />
        <Route path="calculators/:slug" element={<CalculatorPage />} />
        <Route path="menus" element={<Menus />} />
        <Route path="ingredients" element={<Ingredients />} />
        <Route path="category/:id" element={<CategoryPage />} />
        <Route path="support/:slug" element={<Support />} />
        <Route path="favorites" element={<Favorites />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="settings" element={<Settings />} />
        <Route path="glossary" element={<Glossary />} />
        <Route path="standards" element={<Standards />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
