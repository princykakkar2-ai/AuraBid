import React, { useState } from 'react';

const formatMoney = (value) =>
  (Number(value) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const AuctionResults = ({
  room,
  isHost,
  isCompleted,
  busy,
  onSelectItem,
  onUpdateItem,
  onRemoveItem
}) => {
  const [activeTab, setActiveTab] = useState('UPCOMING');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editImg, setEditImg] = useState('');
  const [editPrice, setEditPrice] = useState('');

  const items = activeTab === 'UPCOMING'
    ? room.upcomingItems
    : activeTab === 'SOLD'
      ? room.soldItems
      : room.unsoldItems;

  const beginEdit = (item) => {
    setEditingId(item.id);
    setEditName(item.name || '');
    setEditRole(item.categoryOrRole || '');
    setEditDesc(item.description || '');
    setEditImg(item.imageUrl || '');
    setEditPrice(String(item.basePrice));
  };

  const handleSave = async (itemId) => {
    const ok = await onUpdateItem(itemId, {
      name: editName.trim(),
      categoryOrRole: editRole.trim(),
      description: editDesc.trim() || undefined,
      imageUrl: editImg.trim() || undefined,
      basePrice: Number(editPrice)
    });
    if (ok) setEditingId(null);
  };

  return (
    <div className="ipl-panel p-3 p-md-4">
      <div className="d-flex flex-wrap gap-2 mb-3">
        {[
          { key: 'UPCOMING', label: `Upcoming (${room.upcomingItems.length})` },
          { key: 'SOLD', label: `Sold (${room.soldItems.length})` },
          { key: 'UNSOLD', label: `Unsold (${room.unsoldItems.length})` }
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            className={`ipl-filter-chip ${activeTab === t.key ? 'is-active' : ''}`}
            onClick={() => setActiveTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="text-center py-4 mb-0 small" style={{ color: '#6C7FA0' }}>
          No {activeTab.toLowerCase()} items in this room.
        </p>
      ) : (
        <div className="d-flex flex-column gap-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded d-flex justify-content-between align-items-center flex-wrap gap-2"
              style={{ background: 'rgba(6, 11, 26, 0.72)', border: '1px solid #243356' }}
            >
              {editingId === item.id ? (
                <div className="d-flex flex-column gap-2 w-100">
                  <div className="d-flex flex-wrap gap-2">
                    <input className="form-control form-control-sm ipl-input" style={{ flex: 2 }} value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Name" />
                    <input className="form-control form-control-sm ipl-input" style={{ flex: 1 }} value={editRole} onChange={(e) => setEditRole(e.target.value)} placeholder="Category" />
                    <input type="number" step="0.01" className="form-control form-control-sm ipl-input" style={{ maxWidth: '100px' }} value={editPrice} onChange={(e) => setEditPrice(e.target.value)} />
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    <input className="form-control form-control-sm ipl-input" style={{ flex: 1 }} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} placeholder="Description" />
                    <input type="url" className="form-control form-control-sm ipl-input" style={{ flex: 1 }} value={editImg} onChange={(e) => setEditImg(e.target.value)} placeholder="Image URL" />
                    <button type="button" className="ipl-btn-gold" disabled={busy} onClick={() => handleSave(item.id)}>Save</button>
                    <button type="button" className="ipl-btn-ghost" onClick={() => setEditingId(null)}>Cancel</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="d-flex align-items-center gap-3">
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6, border: '1px solid #243356' }}
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    )}
                    <div>
                      <div className="ipl-display fw-bold text-white" style={{ fontSize: '1.1rem' }}>{item.name}</div>
                      <span className="small" style={{ color: '#94A3B8' }}>
                        {item.categoryOrRole} · Base {formatMoney(item.basePrice)}
                      </span>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    {item.status === 'SOLD' ? (
                      <div className="text-end">
                        <div className="ipl-display fw-bold ipl-tabular" style={{ color: '#10B981', fontSize: '1.15rem' }}>
                          {formatMoney(item.soldPrice)}
                        </div>
                        <span className="small" style={{ color: '#A3B3CE' }}>
                          Winner: <strong className="text-white">{item.winnerParticipantName}</strong>
                        </span>
                      </div>
                    ) : isHost && item.status === 'UPCOMING' && !isCompleted ? (
                      <>
                        {!room.activeItem && (
                          <button type="button" className="ipl-btn-emerald" disabled={busy} onClick={() => onSelectItem(item.id)}>
                            Go Live
                          </button>
                        )}
                        <button type="button" className="ipl-btn-ghost" onClick={() => beginEdit(item)}>Edit</button>
                        <button type="button" className="btn btn-outline-danger btn-sm" disabled={busy} onClick={() => onRemoveItem(item.id)}>
                          Remove
                        </button>
                      </>
                    ) : (
                      <span className="ipl-badge-role" style={{ fontSize: '0.7rem' }}>{item.status}</span>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AuctionResults;
