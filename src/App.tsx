import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { AuthGate } from './auth/AuthGate';
import Home from './pages/Home';
import Space from './pages/Space';
import Stock from './pages/Stock';
import ItemForm from './pages/ItemForm';
import Plan from './pages/Plan';
import Settings from './pages/Settings';
import StockTake from './pages/StockTake';
import ScanAdd from './pages/ScanAdd';
import PhotoAdd from './pages/PhotoAdd';
import ReceiptAdd from './pages/ReceiptAdd';
import ShelfScan from './pages/ShelfScan';
import Shopping from './pages/Shopping';
import AddSheet from './components/AddSheet';
import Icon from './components/Icon';
import UpdatePrompts from './components/UpdatePrompts';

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
              <Route path="/shop" element={<Shopping />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/stocktake" element={<StockTake />} />
              <Route path="/stocktake/:slug" element={<StockTake />} />
              <Route path="/stocktake/:slug/scan" element={<ShelfScan />} />
              <Route path="/add/scan" element={<ScanAdd />} />
              <Route path="/add/photo" element={<PhotoAdd />} />
              <Route path="/add/receipt" element={<ReceiptAdd />} />
            </Routes>
          </main>
          <AddSheet />
          <UpdatePrompts />
          <nav className="navbar">
            <NavLink to="/" end>{({ isActive }) => (<><span className="pill"><Icon name="home" filled={isActive} /></span><span>Home</span></>)}</NavLink>
            <NavLink to="/stock">{({ isActive }) => (<><span className="pill"><Icon name="kitchen" filled={isActive} /></span><span>Stock</span></>)}</NavLink>
            <NavLink to="/plan">{({ isActive }) => (<><span className="pill"><Icon name="restaurant_menu" filled={isActive} /></span><span>Plan</span></>)}</NavLink>
            <NavLink to="/shop">{({ isActive }) => (<><span className="pill"><Icon name="shopping_cart" filled={isActive} /></span><span>Shop</span></>)}</NavLink>
            <NavLink to="/settings">{({ isActive }) => (<><span className="pill"><Icon name="settings" filled={isActive} /></span><span>Settings</span></>)}</NavLink>
          </nav>
        </div>
      </AuthGate>
    </HashRouter>
  );
}
