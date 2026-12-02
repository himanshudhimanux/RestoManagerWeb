import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CopyPlus,
  DoorOpen,
  FileDown,
  LayoutGrid,
  List,
  MoreVertical,
  Pencil,
  Plus,
  Power,
  QrCode,
  Receipt,
  Trash2,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/common/PageHeader';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import StatusBadge from '../../components/common/StatusBadge';
import SearchInput from '../../components/common/SearchInput';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import LoadingButton from '../../components/common/LoadingButton';
import TableFormModal from './TableFormModal';
import BulkTablesModal from './BulkTablesModal';
import QrCodeModal from './QrCodeModal';
import FreeTableDialog from './FreeTableDialog';
import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import { useSocketEvent } from '../../realtime/RealtimeProvider';
import BillRequestBadge from '../../components/common/BillRequestBadge';
import { tableApi } from '../../api/table.api';
import { downloadFile } from '../../utils/download';
import { getErrorMessage } from '../../utils/apiError';
import { ROLES } from '../../utils/roles';

const VIEW_KEY = 'rm.tablesView';
const naturalSort = (a, b) => a.number.localeCompare(b.number, 'en', { numeric: true, sensitivity: 'base' });

function readView() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

/** Inactive tables show "Inactive"; active ones show live occupancy. */
function TableStatus({ table }) {
  if (table.status === 'inactive') return <StatusBadge status="inactive" />;
  return <StatusBadge status={table.occupancy === 'occupied' ? 'occupied' : 'available'} />;
}

function sessionSummary(session) {
  const since = new Date(session.startedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  return `${session.guestCount} guest${session.guestCount === 1 ? '' : 's'} · ${session.orderCount} order${session.orderCount === 1 ? '' : 's'} · since ${since}`;
}

function TableActions({ table, onEdit, onToggle, onDelete }) {
  return (
    <div className="dropdown">
      <button
        type="button"
        className="btn btn-light btn-icon"
        data-bs-toggle="dropdown"
        aria-expanded="false"
        aria-label={`More actions for table ${table.number}`}
      >
        <MoreVertical size={16} />
      </button>
      <ul className="dropdown-menu dropdown-menu-end">
        <li>
          <button type="button" className="dropdown-item" onClick={() => onEdit(table)}>
            <Pencil size={15} aria-hidden="true" /> Edit
          </button>
        </li>
        <li>
          <button type="button" className="dropdown-item" onClick={() => onToggle(table)}>
            <Power size={15} aria-hidden="true" /> {table.status === 'active' ? 'Deactivate' : 'Activate'}
          </button>
        </li>
        <li><hr className="dropdown-divider" /></li>
        <li>
          <button type="button" className="dropdown-item text-danger" onClick={() => onDelete(table)}>
            <Trash2 size={15} aria-hidden="true" /> Delete
          </button>
        </li>
      </ul>
    </div>
  );
}

export default function TablesPage() {
  const { user } = useAuth();
  const canManage = [ROLES.OWNER, ROLES.MANAGER].includes(user.role);

  const { data: tables, setData: setTables, loading, error, reload } = useFetch(() => tableApi.list(), []);
  const [view, setView] = useState(readView);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const [formTable, setFormTable] = useState(undefined); // undefined = closed, null = add, object = edit
  const [showBulk, setShowBulk] = useState(false);
  const [qrTable, setQrTable] = useState(null);
  const [deleteTable, setDeleteTable] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [freeTable, setFreeTable] = useState(null);
  const canBill = [ROLES.OWNER, ROLES.MANAGER].includes(user.role);

  // Live occupancy: guests scanning in, orders placed, tables freed. Bursts are coalesced.
  const refreshTimer = useRef(null);
  const scheduleRefresh = useCallback(() => {
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => reload(), 400);
  }, [reload]);
  useEffect(() => () => clearTimeout(refreshTimer.current), []);
  useSocketEvent('table:updated', scheduleRefresh);
  useSocketEvent('bill:updated', scheduleRefresh);
  useSocketEvent('connect', scheduleRefresh);

  const changeView = (next) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // Preference just isn't remembered.
    }
  };

  const upsert = (table) =>
    setTables((list) => {
      const exists = list.some((t) => t._id === table._id);
      return (exists ? list.map((t) => (t._id === table._id ? table : t)) : [...list, table]).sort(naturalSort);
    });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const matchesStatus = (t) => {
      if (!status) return true;
      if (status === 'inactive') return t.status === 'inactive';
      if (status === 'occupied' || status === 'available') return t.status === 'active' && t.occupancy === status;
      return t.status === status;
    };
    return (tables || []).filter(
      (t) => matchesStatus(t) && (!term || t.number.toLowerCase().includes(term) || (t.name || '').toLowerCase().includes(term)),
    );
  }, [tables, search, status]);

  const activeCount = (tables || []).filter((t) => t.status === 'active').length;
  const occupiedCount = (tables || []).filter((t) => t.occupancy === 'occupied').length;


  const handleToggle = async (table) => {
    const next = table.status === 'active' ? 'inactive' : 'active';
    try {
      upsert(await tableApi.update(table._id, { status: next }));
      toast.success(`Table ${table.number} ${next === 'active' ? 'activated' : 'deactivated'}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await tableApi.remove(deleteTable._id);
      setTables((list) => list.filter((t) => t._id !== deleteTable._id));
      toast.success(`Table ${deleteTable.number} deleted`);
      setDeleteTable(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadAll = async () => {
    setDownloadingAll(true);
    try {
      await downloadFile(tableApi.qrPdfUrl(), 'table-qr-codes.pdf');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDownloadingAll(false);
    }
  };

  const actions = canManage && tables?.length > 0 && (
    <>
      <LoadingButton className="btn btn-light" loading={downloadingAll} onClick={handleDownloadAll} disabled={!activeCount}>
        <FileDown size={16} aria-hidden="true" /> Download all QR
      </LoadingButton>
      <button type="button" className="btn btn-light" onClick={() => setShowBulk(true)}>
        <CopyPlus size={16} aria-hidden="true" /> Add multiple
      </button>
      <button type="button" className="btn btn-primary" onClick={() => setFormTable(null)}>
        <Plus size={16} aria-hidden="true" /> Add Table
      </button>
    </>
  );

  let body;
  if (loading && !tables) {
    body = <div className="card"><div className="card-body"><LoadingSkeleton rows={4} height={72} /></div></div>;
  } else if (error) {
    body = <div className="card"><div className="card-body"><ErrorState error={error} onRetry={reload} /></div></div>;
  } else if (!tables.length) {
    body = (
      <div className="card">
        <div className="card-body">
          <EmptyState
            icon={QrCode}
            title="No tables added yet"
            description={
              canManage
                ? 'Add your tables to generate QR codes that customers scan to view the menu and order.'
                : 'Tables will appear here once your manager adds them.'
            }
            action={
              canManage && (
                <div className="d-flex flex-wrap gap-2 justify-content-center">
                  <button type="button" className="btn btn-primary" onClick={() => setFormTable(null)}>
                    <Plus size={16} aria-hidden="true" /> Add Table
                  </button>
                  <button type="button" className="btn btn-light" onClick={() => setShowBulk(true)}>
                    <CopyPlus size={16} aria-hidden="true" /> Add multiple
                  </button>
                </div>
              )
            }
          />
        </div>
      </div>
    );
  } else {
    body = (
      <>
        <div className="rm-toolbar">
          <SearchInput value={search} onChange={setSearch} placeholder="Search table number or name" label="Search tables" />
          <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
            <option value="">All tables</option>
            <option value="available">Available</option>
            <option value="occupied">Occupied</option>
            <option value="inactive">Inactive</option>
          </select>
          <span className="rm-text-muted rm-text-sm ms-sm-auto">
            {tables.length} table{tables.length === 1 ? '' : 's'} · {occupiedCount} occupied
          </span>
          <div className="rm-segmented" role="group" aria-label="View">
            <button type="button" className={view === 'grid' ? 'active' : ''} onClick={() => changeView('grid')} aria-pressed={view === 'grid'}>
              <LayoutGrid size={15} aria-hidden="true" /> Grid
            </button>
            <button type="button" className={view === 'list' ? 'active' : ''} onClick={() => changeView('list')} aria-pressed={view === 'list'}>
              <List size={15} aria-hidden="true" /> List
            </button>
          </div>
        </div>

        {!filtered.length ? (
          <div className="card"><div className="card-body">
            <EmptyState icon={QrCode} title="No tables match your filters" description="Try a different search or status." />
          </div></div>
        ) : view === 'grid' ? (
          <div className="rm-table-grid">
            {filtered.map((table) => (
              <article key={table._id} className={`rm-table-tile${table.status === 'inactive' ? ' is-inactive' : ''}`}>
                <div className="d-flex align-items-start justify-content-between gap-2">
                  <div className="min-w-0">
                    <div className="rm-text-sm rm-text-muted">Table</div>
                    <div className="rm-table-number">{table.number}</div>
                    {table.name && <div className="rm-text-muted text-truncate">{table.name}</div>}
                  </div>
                  {canManage && <TableActions table={table} onEdit={setFormTable} onToggle={handleToggle} onDelete={setDeleteTable} />}
                </div>
                <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap">
                  <span className="rm-text-muted d-inline-flex align-items-center gap-1">
                    <Users size={15} aria-hidden="true" /> {table.capacity} seats
                  </span>
                  <TableStatus table={table} />
                </div>
                {table.session && <div className="rm-text-sm rm-text-muted">{sessionSummary(table.session)}</div>}
                {table.session?.billRequest && <div><BillRequestBadge request={table.session.billRequest} /></div>}
                <div className="d-flex flex-wrap gap-2 mt-auto">
                  {table.session && canBill && (
                    <Link to={`/admin/billing/sessions/${table.session._id}`} className="btn btn-light flex-fill">
                      <Receipt size={16} aria-hidden="true" /> Bill
                    </Link>
                  )}
                  {table.session && (
                    <button type="button" className="btn btn-light flex-fill" onClick={() => setFreeTable(table)}>
                      <DoorOpen size={16} aria-hidden="true" /> Free table
                    </button>
                  )}
                  {canManage && (
                    <button type="button" className="btn btn-light flex-fill" onClick={() => setQrTable(table)}>
                      <QrCode size={16} aria-hidden="true" /> QR Code
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="card rm-table-card">
            <div className="card-body table-responsive">
              <table className="table rm-table">
                <thead>
                  <tr>
                    <th scope="col">Table</th>
                    <th scope="col">Name</th>
                    <th scope="col">Seats</th>
                    <th scope="col">Status</th>
                    <th scope="col">Current session</th>
                    <th scope="col" className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((table) => (
                    <tr key={table._id}>
                      <td className="rm-cell-title">{table.number}</td>
                      <td>{table.name || <span className="rm-text-muted">—</span>}</td>
                      <td>{table.capacity}</td>
                      <td><TableStatus table={table} /></td>
                      <td className="rm-text-sm">
                        {table.session ? sessionSummary(table.session) : <span className="rm-text-muted">—</span>}
                        {table.session?.billRequest && <div className="mt-1"><BillRequestBadge request={table.session.billRequest} /></div>}
                      </td>
                      <td>
                        <div className="d-flex justify-content-end gap-2">
                          {table.session && canBill && (
                            <Link to={`/admin/billing/sessions/${table.session._id}`} className="btn btn-light btn-sm">
                              <Receipt size={15} aria-hidden="true" /> Bill
                            </Link>
                          )}
                          {table.session && (
                            <button type="button" className="btn btn-light btn-sm" onClick={() => setFreeTable(table)}>
                              <DoorOpen size={15} aria-hidden="true" /> Free
                            </button>
                          )}
                          {canManage && (
                            <>
                              <button type="button" className="btn btn-light btn-sm" onClick={() => setQrTable(table)}>
                                <QrCode size={15} aria-hidden="true" /> QR
                              </button>
                              <TableActions table={table} onEdit={setFormTable} onToggle={handleToggle} onDelete={setDeleteTable} />
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <PageHeader title="Tables & QR Codes" subtitle="Each table has its own QR code that opens your digital menu." actions={actions} />
      {body}

      <TableFormModal
        show={formTable !== undefined}
        table={formTable || null}
        onClose={() => setFormTable(undefined)}
        onSaved={(table) => {
          upsert(table);
          setFormTable(undefined);
        }}
      />
      <BulkTablesModal
        show={showBulk}
        onClose={() => setShowBulk(false)}
        onCreated={(created) => {
          setTables((list) => [...list, ...created].sort(naturalSort));
          setShowBulk(false);
        }}
      />
      <QrCodeModal
        table={qrTable}
        onClose={() => setQrTable(null)}
        onUpdated={(table) => {
          upsert(table);
          setQrTable(table);
        }}
      />
      <ConfirmDialog
        show={Boolean(deleteTable)}
        title="Delete table?"
        message={
          deleteTable && (
            <>
              Table <strong>{deleteTable.number}</strong> and its QR code will be removed. Printed QR cards for this table will stop working.
            </>
          )
        }
        confirmLabel="Delete table"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTable(null)}
      />
      <FreeTableDialog
        table={freeTable}
        billLink={freeTable?.session && canBill ? `/admin/billing/sessions/${freeTable.session._id}` : null}
        onClose={() => setFreeTable(null)}
        onFreed={(table) => {
          upsert(table);
          setFreeTable(null);
        }}
      />
    </>
  );
}
