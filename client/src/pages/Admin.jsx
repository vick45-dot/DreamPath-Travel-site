import { useState } from 'react';
import { api } from '../api';
import { useApi } from '../hooks';
import { useToast } from '../toast';
import { kes, shortDate } from '../format';

export default function Admin() {
  const toast = useToast();
  const overview = useApi('/admin/overview');
  const vendors = useApi('/admin/vendors');
  const [busy, setBusy] = useState(false);
  const o = overview.data;

  const setStatus = async (id, status) => {
    try { await api(`/admin/vendors/${id}/status`, { method: 'POST', body: { status } }); toast(status === 'approved' ? 'Vendor approved.' : 'Vendor suspended.'); vendors.reload(); overview.reload(); }
    catch (err) { toast(err.message, 'bad'); }
  };
  const runJobs = async () => {
    setBusy(true);
    try {
      const r = await api('/admin/run-jobs', { method: 'POST' });
      const n = r.pruned.reduce((s, x) => s + x.pruned.length, 0);
      toast(n ? `Removed ${n} member${n === 1 ? '' : 's'} past the deadline and queued refunds.` : 'Nothing to remove. Reminders were sent.');
      overview.reload();
    } catch (err) { toast(err.message, 'bad'); } finally { setBusy(false); }
  };

  return (
    <>
      <div className="page-head"><div><h1>Administration</h1><p>Approve vendors and keep an eye on money moving through trips.</p></div>
        <button className="btn btn-quiet" onClick={runJobs} disabled={busy}>{busy ? 'Running' : 'Run deadline checks now'}</button></div>
      {o && (
        <div className="panel" style={{ marginBottom: 20 }}>
          <div className="facts">
            <div><b>{o.travellers}</b><span>Travellers</span></div>
            <div><b>{o.vendors}</b><span>Approved vendors{o.pending_vendors ? `, ${o.pending_vendors} waiting` : ''}</span></div>
            <div><b>{o.trips}</b><span>Trips, {o.locked_trips} locked in</span></div>
            <div><b className="num">{kes(o.deposits - o.refunds)}</b><span>Net deposits across {o.ledger_entries} ledger entries</span></div>
          </div>
        </div>
      )}
      <h2 style={{ marginBottom: 12 }}>Vendors</h2>
      <div className="panel flush scroll-x">
        <table className="table"><thead><tr><th>Business</th><th>Contact</th><th>Listings</th><th>Joined</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {((vendors.data && vendors.data.vendors) || []).map((v) => (
              <tr key={v.user_id}>
                <td><b>{v.business_name}</b><div className="xs muted">{v.full_name}</div></td>
                <td className="small">{v.email}<div className="xs muted">{v.phone}</div></td>
                <td className="num">{v.listings}</td><td>{shortDate(v.created_at)}</td>
                <td><span className={`chip ${v.vendor_status === 'approved' ? 'ok' : v.vendor_status === 'pending' ? 'warn' : 'bad'}`}>{v.vendor_status}</span></td>
                <td><div className="row" style={{ '--gap': '6px', justifyContent: 'flex-end' }}>
                  {v.vendor_status !== 'approved' && <button className="btn btn-ink btn-sm" onClick={() => setStatus(v.user_id, 'approved')}>Approve</button>}
                  {v.vendor_status === 'approved' && <button className="btn btn-danger btn-sm" onClick={() => setStatus(v.user_id, 'suspended')}>Suspend</button>}
                </div></td>
              </tr>))}
          </tbody></table>
      </div>
    </>
  );
}
