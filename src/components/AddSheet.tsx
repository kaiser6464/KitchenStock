import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon';

// Floating + button with the three ways to add an item. Keeps the current space if you're in one.
export default function AddSheet() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const slug = pathname.match(/^\/c\/([^/]+)/)?.[1];
  const q = slug ? `?space=${slug}` : '';
  const close = () => setOpen(false);
  if (!(pathname === '/' || pathname === '/stock' || pathname.startsWith('/c/'))) return null;
  return (
    <>
      <button className="fab" aria-label="Add item" onClick={() => setOpen(true)}><Icon name="add" /></button>
      {open && (
        <div className="scrim" onClick={close}>
          <div className="sheet" role="dialog" aria-label="Add an item" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <h2>Add an item</h2>
            <Link to={`/add/scan${q}`} className="sheet-option" onClick={close}><Icon name="barcode_scanner" /><span>Scan barcode</span></Link>
            <Link to={`/add/photo${q}`} className="sheet-option" onClick={close}><Icon name="photo_camera" /><span>Take a photo</span></Link>
            <Link to="/add/receipt" className="sheet-option" onClick={close}><Icon name="receipt_long" /><span>Scan a receipt</span></Link>
            <Link to={`/item/new${q}`} className="sheet-option" onClick={close}><Icon name="edit" /><span>Type it in</span></Link>
          </div>
        </div>
      )}
    </>
  );
}
