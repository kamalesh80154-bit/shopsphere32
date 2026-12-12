import { useState } from 'react';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { ecommerceApi } from '../services/api';
import useTask from '../hooks/useTask';
import useRemote from '../hooks/useRemote';
import RequestState from '../components/common/RequestState';
import PageHeader from '../components/ui/PageHeader';
import StatusBadge from '../components/ui/StatusBadge';
const api = ecommerceApi.addresses;
const fields = {
  label: 'Label',
  recipientName: 'Recipient',
  phone: 'Phone',
  line1: 'House and street',
  line2: 'Landmark (optional)',
  city: 'City',
  state: 'State',
  postalCode: 'Postal code',
  country: 'Country code',
};
export default function Addresses({ state, selected, choose }) {
  const [edit, setEdit] = useState(null);
  const { busy, run } = useTask();
  function update(fn) {
    run(async () => {
      const response = await fn();
      if (response.data?.id) choose?.(response.data.id);
      setEdit(null);
      state.retry();
    });
  }
  function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    data.isDefault = form.elements.isDefault.checked;
    update(() => (edit.id ? api.update(edit.id, data) : api.create(data)));
  }
  return (
    <article className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2">
          <MapPin size={20} className="text-blue-600" />
          Delivery addresses
        </h2>
        {!edit && (
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
            onClick={() => setEdit({ label: 'Home', country: 'IN' })}
          >
            <Plus size={16} />
            Add address
          </button>
        )}
      </div>
      <RequestState state={state}>
        {!state.data?.length && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center text-sm text-slate-500">
            Add an address to receive your orders.
          </div>
        )}
        <div className="grid gap-3">
          {state.data?.map((a) => (
            <section
              key={a.id}
              className={
                'border rounded-2xl p-4 transition-all ' +
                (selected === a.id
                  ? 'bg-blue-50/70 border-blue-600 ring-1 ring-blue-600/20'
                  : 'border-slate-200 hover:border-slate-300')
              }
            >
              <label className="block cursor-pointer">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {choose && (
                      <input
                        type="radio"
                        name="address"
                        checked={selected === a.id}
                        onChange={() => choose(a.id)}
                      />
                    )}
                    <strong className="text-slate-900">
                      {a.label} · {a.recipientName}
                    </strong>
                  </div>
                  {a.isDefault && <StatusBadge status="default" label="Default" />}
                </div>
                <span className="block mt-2 text-sm text-slate-600">
                  {[a.line1, a.line2, a.city, a.state, a.postalCode, a.country, a.phone]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </label>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                  onClick={() => setEdit(a)}
                >
                  <Pencil size={13} />
                  Edit
                </button>
                {!a.isDefault && (
                  <button
                    type="button"
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors"
                    onClick={() => update(() => api.setDefault(a.id))}
                  >
                    Set default
                  </button>
                )}
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors ml-auto"
                  onClick={() =>
                    window.confirm('Delete this address?') && update(() => api.remove(a.id))
                  }
                >
                  <Trash2 size={13} />
                  Delete
                </button>
              </div>
            </section>
          ))}
        </div>
      </RequestState>
      {edit && (
        <form
          key={edit.id || 'new'}
          className="field sm:grid-cols-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
          onSubmit={submit}
        >
          {Object.entries(fields).map(([name, label]) => (
            <label key={name}>
              {label}
              <input
                name={name}
                defaultValue={edit[name] || ''}
                required={name !== 'line2'}
                maxLength={name === 'country' ? 2 : 255}
              />
            </label>
          ))}
          <label className="sm:col-span-2 flex items-center gap-2 pt-1 cursor-pointer">
            <input type="checkbox" name="isDefault" defaultChecked={edit.isDefault} /> Default
            delivery address
          </label>
          <div className="tools sm:col-span-2 pt-1">
            <button disabled={busy} className="action">
              Save address
            </button>
            <button
              type="button"
              className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              onClick={() => setEdit(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </article>
  );
}
export function AddressBook() {
  const state = useRemote('/users/me/addresses');
  return (
    <main className="shop-page">
      <PageHeader
        backTo="/account"
        backLabel="Account"
        title="Saved addresses"
        subtitle="Manage delivery locations for faster checkout."
      />
      <Addresses state={state} />
    </main>
  );
}
