import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { AuthGate } from './auth/AuthGate';
import Home from './pages/Home';
import Space from './pages/Space';
import Stock from './pages/Stock';
import ItemForm from './pages/ItemForm';
import Plan from './pages/Plan';
import Settings from './pages/Settings';
import StockTake from './pages/StockTake';

export default function App() {
  return (
    <HashRouter>
      <AuthGate>
        <div className="app">
          <main className="content">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/c/:slug" element={<Space />} />
              <Route path="/stock" element={<Stock />} />
              <Route path="/item/new" element={<ItemForm />} />
              <Route path="/item/:id" element={<ItemForm />} />
              <Route path="/plan" element={<Plan />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/stocktake" element={<StockTake />} />
              <Route path="/stocktake/:slug" element={<StockTake />} />
            </Routes>
          </main>
          <nav className="tabbar">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/stock">Stock</NavLink>
            <NavLink to="/plan">Plan</NavLink>
            <NavLink to="/settings">Settings</NavLink>
          </nav>
        </div>
      </AuthGate>
    </HashRouter>
  );
}
