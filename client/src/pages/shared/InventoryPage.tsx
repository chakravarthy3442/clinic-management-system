import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownCircle, ArrowUpCircle, Plus } from 'lucide-react';
import { AdminLayout } from '../../components/layouts/DashboardShell';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { SearchBar } from '../../components/ui/SearchBar';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useToast } from '../../context/ToastContext';
import { api, ApiError } from '../../lib/api';
import { formatDate, formatINR } from '../../lib/format';

export const InventoryPage: React.FC<{ defaultTab?: 'medicines' | 'suppliers' | 'transactions' }> = ({
  defaultTab = 'medicines',
}) => {
  const toast = useToast();
  const [tab, setTab] = useState<'medicines' | 'suppliers' | 'transactions'>(defaultTab);
  const [medicines, setMedicines] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<{ lowStock: any[]; expiringBatches: any[] }>({
    lowStock: [],
    expiringBatches: [],
  });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [addMedOpen, setAddMedOpen] = useState(false);
  const [addSupOpen, setAddSupOpen] = useState(false);
  const [stockInMed, setStockInMed] = useState<any>(null);
  const [stockOutMed, setStockOutMed] = useState<any>(null);

  const [medForm, setMedForm] = useState({
    name: '',
    ayurvedicCategory: 'Churna',
    manufacturer: '',
    unit: 'Bottle',
    reorderLevel: 10,
  });

  const [supForm, setSupForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    gstNumber: '',
  });

  const [stockInForm, setStockInForm] = useState({
    supplierId: '',
    batchNumber: '',
    purchasePrice: 150,
    sellingPrice: 220,
    quantity: 20,
    expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  });

  const [stockOutQty, setStockOutQty] = useState(1);

  const load = useCallback(async () => {
    try {
      const [medRes, supRes, txRes, alertRes] = await Promise.all([
        api.get<{ medicines: any[] }>(`/inventory/medicines?search=${encodeURIComponent(search)}`),
        api.get<{ suppliers: any[] }>('/inventory/suppliers'),
        api.get<{ transactions: any[] }>('/inventory/transactions'),
        api.get<{ lowStock: any[]; expiringBatches: any[] }>('/inventory/alerts'),
      ]);
      setMedicines(medRes.medicines);
      setSuppliers(supRes.suppliers);
      setTransactions(txRes.transactions);
      setAlerts(alertRes);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load inventory.');
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/inventory/medicines', medForm);
      toast.success('Ayurvedic medicine added.');
      setAddMedOpen(false);
      setMedForm({ name: '', ayurvedicCategory: 'Churna', manufacturer: '', unit: 'Bottle', reorderLevel: 10 });
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to add medicine.');
    }
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/inventory/suppliers', supForm);
      toast.success('Supplier added.');
      setAddSupOpen(false);
      setSupForm({ name: '', contactPerson: '', phone: '', email: '', address: '', gstNumber: '' });
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to add supplier.');
    }
  };

  const handleStockIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockInMed) return;
    try {
      await api.post(`/inventory/medicines/${stockInMed.id}/stock-in`, {
        ...stockInForm,
        supplierId: stockInForm.supplierId || null,
      });
      toast.success('Batch stock added.');
      setStockInMed(null);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Stock-in failed.');
    }
  };

  const handleStockOut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockOutMed) return;
    try {
      await api.post(`/inventory/medicines/${stockOutMed.id}/stock-out`, {
        quantity: Number(stockOutQty),
        transactionType: 'STOCK_OUT',
      });
      toast.success('Stock deducted.');
      setStockOutMed(null);
      load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Stock-out failed.');
    }
  };

  const medCols: Column<any>[] = [
    { key: 'code', header: 'Medicine ID', render: (m) => <span className="font-bold text-[#164B36]">{m.medicineCode}</span> },
    {
      key: 'name',
      header: 'Medicine Name',
      render: (m) => (
        <div>
          <div className="font-semibold">{m.name}</div>
          <div className="text-xs text-[#80664A]">{m.ayurvedicCategory} • {m.manufacturer}</div>
        </div>
      ),
    },
    { key: 'qty', header: 'Available Qty', render: (m) => `${m.totalAvailable} ${m.unit}(s)` },
    { key: 'price', header: 'Selling Price', render: (m) => formatINR(m.defaultSellingPrice) },
    {
      key: 'expiry',
      header: 'Nearest Expiry',
      render: (m) => (
        <span className={m.isExpiringSoon || m.hasExpired ? 'text-red-700 font-semibold' : ''}>
          {formatDate(m.nearestExpiry)}
        </span>
      ),
    },
    { key: 'status', header: 'Stock Status', render: (m) => <StatusBadge status={m.stockStatus} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (m) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStockInMed(m)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#164B36] text-white text-xs font-semibold"
          >
            <ArrowDownCircle className="w-3.5 h-3.5" />
            Stock In
          </button>
          <button
            type="button"
            onClick={() => {
              setStockOutMed(m);
              setStockOutQty(1);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5DEC9] text-[#80664A] text-xs font-semibold"
          >
            <ArrowUpCircle className="w-3.5 h-3.5" />
            Out
          </button>
        </div>
      ),
    },
  ];

  const supCols: Column<any>[] = [
    { key: 'code', header: 'Code', render: (s) => <span className="font-bold text-[#164B36]">{s.supplierCode}</span> },
    { key: 'name', header: 'Supplier Name', render: (s) => s.name },
    { key: 'contact', header: 'Contact Person', render: (s) => s.contactPerson || '—' },
    { key: 'phone', header: 'Phone', render: (s) => s.phone },
    { key: 'gst', header: 'GST Number', render: (s) => s.gstNumber || '—' },
    { key: 'batches', header: 'Batches Supplied', render: (s) => s._count?.batches ?? 0 },
  ];

  const txCols: Column<any>[] = [
    { key: 'date', header: 'Date', render: (t) => formatDate(t.createdAt) },
    { key: 'med', header: 'Medicine', render: (t) => t.medicine?.name },
    { key: 'batch', header: 'Batch', render: (t) => t.batch?.batchNumber || '—' },
    { key: 'type', header: 'Type', render: (t) => <StatusBadge status={t.transactionType} /> },
    { key: 'qty', header: 'Qty Change', render: (t) => <span className="font-bold">{t.quantity > 0 ? `+${t.quantity}` : t.quantity}</span> },
    { key: 'by', header: 'By', render: (t) => t.performedBy?.fullName || 'System' },
  ];

  return (
    <AdminLayout pageTitle={tab === 'suppliers' ? 'Ayurvedic Suppliers' : 'Medicines & Inventory'}>
      <div className="space-y-5">
        {(alerts.lowStock.length > 0 || alerts.expiringBatches.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {alerts.lowStock.length > 0 && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs space-y-1">
                <div className="font-bold text-amber-900 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  Low-Stock Alerts ({alerts.lowStock.length})
                </div>
                {alerts.lowStock.map((m) => (
                  <div key={m.id}>
                    {m.name}: <strong>{m.availableQuantity}</strong> left (Reorder: {m.reorderLevel})
                  </div>
                ))}
              </div>
            )}
            {alerts.expiringBatches.length > 0 && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs space-y-1">
                <div className="font-bold text-rose-900 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  Expiring Soon Batches ({alerts.expiringBatches.length})
                </div>
                {alerts.expiringBatches.map((b) => (
                  <div key={b.id}>
                    {b.medicine.name} (Batch {b.batchNumber}): Expires {formatDate(b.expiryDate)}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-white border border-[#E5DEC9] p-1">
            {(['medicines', 'suppliers', 'transactions'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                  tab === t ? 'bg-[#164B36] text-white' : 'text-[#80664A]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <SearchBar value={search} onChange={setSearch} placeholder="Search medicines..." className="w-56" />
            <button
              type="button"
              onClick={() => (tab === 'suppliers' ? setAddSupOpen(true) : setAddMedOpen(true))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#164B36] text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4 text-[#C5A45B]" />
              {tab === 'suppliers' ? 'Add Supplier' : 'Add Medicine'}
            </button>
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton />
        ) : tab === 'medicines' ? (
          <DataTable columns={medCols} data={medicines} keyExtractor={(m) => m.id} />
        ) : tab === 'suppliers' ? (
          <DataTable columns={supCols} data={suppliers} keyExtractor={(s) => s.id} />
        ) : (
          <DataTable columns={txCols} data={transactions} keyExtractor={(t) => t.id} />
        )}
      </div>

      {/* Add Medicine Modal */}
      <Modal open={addMedOpen} onClose={() => setAddMedOpen(false)} title="Add Ayurvedic Medicine">
        <form onSubmit={handleAddMedicine} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Medicine Name *</label>
            <input
              type="text"
              required
              value={medForm.name}
              onChange={(e) => setMedForm({ ...medForm, name: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Ayurvedic Category</label>
              <input
                type="text"
                required
                value={medForm.ayurvedicCategory}
                onChange={(e) => setMedForm({ ...medForm, ayurvedicCategory: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Manufacturer *</label>
              <input
                type="text"
                required
                value={medForm.manufacturer}
                onChange={(e) => setMedForm({ ...medForm, manufacturer: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Unit</label>
              <input
                type="text"
                value={medForm.unit}
                onChange={(e) => setMedForm({ ...medForm, unit: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Reorder Level</label>
              <input
                type="number"
                value={medForm.reorderLevel}
                onChange={(e) => setMedForm({ ...medForm, reorderLevel: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 border border-[#E5DEC9] rounded-xl text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddMedOpen(false)} className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold">Save Medicine</button>
          </div>
        </form>
      </Modal>

      {/* Add Supplier Modal */}
      <Modal open={addSupOpen} onClose={() => setAddSupOpen(false)} title="Add Medicine Supplier">
        <form onSubmit={handleAddSupplier} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Supplier Name *</label>
              <input type="text" required value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Contact Person</label>
              <input type="text" value={supForm.contactPerson} onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Phone *</label>
              <input type="text" required value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">GST Number</label>
              <input type="text" value={supForm.gstNumber} onChange={(e) => setSupForm({ ...supForm, gstNumber: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddSupOpen(false)} className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold">Save Supplier</button>
          </div>
        </form>
      </Modal>

      {/* Stock In Modal */}
      <Modal open={Boolean(stockInMed)} onClose={() => setStockInMed(null)} title={`Stock In — ${stockInMed?.name || ''}`}>
        <form onSubmit={handleStockIn} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Supplier</label>
              <select
                value={stockInForm.supplierId}
                onChange={(e) => setStockInForm({ ...stockInForm, supplierId: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-[#E5DEC9] rounded-xl text-sm"
              >
                <option value="">Select supplier...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Batch Number *</label>
              <input type="text" required value={stockInForm.batchNumber} onChange={(e) => setStockInForm({ ...stockInForm, batchNumber: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Quantity *</label>
              <input type="number" min={1} required value={stockInForm.quantity} onChange={(e) => setStockInForm({ ...stockInForm, quantity: Number(e.target.value) })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Expiry Date *</label>
              <input type="date" required value={stockInForm.expiryDate} onChange={(e) => setStockInForm({ ...stockInForm, expiryDate: e.target.value })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Purchase Price (₹)</label>
              <input type="number" min={0} step="0.01" required value={stockInForm.purchasePrice} onChange={(e) => setStockInForm({ ...stockInForm, purchasePrice: Number(e.target.value) })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Selling Price (₹)</label>
              <input type="number" min={0} step="0.01" required value={stockInForm.sellingPrice} onChange={(e) => setStockInForm({ ...stockInForm, sellingPrice: Number(e.target.value) })} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setStockInMed(null)} className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold">Add Batch Stock</button>
          </div>
        </form>
      </Modal>

      {/* Stock Out Modal */}
      <Modal open={Boolean(stockOutMed)} onClose={() => setStockOutMed(null)} title={`Stock Out — ${stockOutMed?.name || ''}`} maxWidth="max-w-sm">
        <form onSubmit={handleStockOut} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#80664A] mb-1">Quantity to Deduct</label>
            <input type="number" min={1} max={stockOutMed?.totalAvailable || 1} value={stockOutQty} onChange={(e) => setStockOutQty(Number(e.target.value))} className="w-full px-3.5 py-2 border border-[#E5DEC9] rounded-xl text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setStockOutMed(null)} className="px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#164B36] text-white text-sm font-semibold">Deduct Stock</button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
};
