import { useState } from 'react';
import { Plus, Save } from 'lucide-react';
import type { MethodeChargesFournisseurs, ParametresApp } from '@/domain';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function ParametresPage() {
  const { parametres, categories, peut, executer } = useAppStore();
  const [form, setForm] = useState<ParametresApp>(() => ({ ...parametres }));
  const [nouvelleCat, setNouvelleCat] = useState('');

  const peutModifier = peut('parametres', 'modifier');

  const sauvegarder = (e: React.FormEvent) => {
    e.preventDefault();
    void executer((uid) => dataSource.enregistrerParametres(form, uid), 'Paramètres enregistrés.');
  };

  const ajouterCategorie = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nouvelleCat.trim()) return;
    const ok = await executer(
      (uid) => dataSource.enregistrerCategorie({ libelle: nouvelleCat.trim(), actif: true }, uid),
      'Catégorie ajoutée.',
    );
    if (ok) setNouvelleCat('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Paramètres généraux & fiscalité</h1>
        <p className="text-xs text-ink-soft">
          Structure, seuils de péremption, paramétrage fiscal (TVA estimée) et règles de gestion.
        </p>
      </div>

      <form onSubmit={sauvegarder} className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card card-pad space-y-3.5">
          <h2 className="font-display text-base font-bold text-ink">Structure & seuils</h2>
          <div>
            <label className="field-label">Nom de la structure (en-tête des éditions A4)</label>
            <input type="text" disabled={!peutModifier} value={form.nomStructure} onChange={(e) => setForm({ ...form, nomStructure: e.target.value })} className="input" />
          </div>
          <div>
            <label className="field-label">Adresse</label>
            <input type="text" disabled={!peutModifier} value={form.adresseStructure} onChange={(e) => setForm({ ...form, adresseStructure: e.target.value })} className="input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Seuil « À surveiller » (jours)</label>
              <input type="number" min={1} disabled={!peutModifier} value={form.seuilSurveillerJours} onChange={(e) => setForm({ ...form, seuilSurveillerJours: Number(e.target.value) })} className="input" />
            </div>
            <div>
              <label className="field-label">Seuil « Urgent » (jours)</label>
              <input type="number" min={1} disabled={!peutModifier} value={form.seuilUrgentJours} onChange={(e) => setForm({ ...form, seuilUrgentJours: Number(e.target.value) })} className="input" />
            </div>
            <div>
              <label className="field-label">Seuil validation financière (FCFA)</label>
              <input type="number" min={0} disabled={!peutModifier} value={form.seuilValidation} onChange={(e) => setForm({ ...form, seuilValidation: Number(e.target.value) })} className="input" />
            </div>
            <div>
              <label className="field-label">ID Client Mediciel</label>
              <input type="number" disabled={!peutModifier} value={form.idmedicielClient} onChange={(e) => setForm({ ...form, idmedicielClient: Number(e.target.value) })} className="input" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              disabled={!peutModifier}
              checked={form.autoriserDerogationSolde}
              onChange={(e) => setForm({ ...form, autoriserDerogationSolde: e.target.checked })}
            />
            Autoriser les transferts avec solde insuffisant (sur dérogation tracée)
          </label>
        </div>

        <div className="card card-pad space-y-3.5">
          <h2 className="font-display text-base font-bold text-ink">Fiscalité & comptabilisation</h2>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="field-label">Taux TVA (%)</label>
              <input type="number" min={0} max={30} disabled={!peutModifier} value={form.tauxTva} onChange={(e) => setForm({ ...form, tauxTva: Number(e.target.value) })} className="input" />
            </div>
            <div>
              <label className="field-label">Base de calcul</label>
              <select disabled={!peutModifier} value={form.baseTva} onChange={(e) => setForm({ ...form, baseTva: e.target.value as 'ttc' | 'ht' })} className="input">
                <option value="ttc">TTC</option>
                <option value="ht">HT</option>
              </select>
            </div>
            <div>
              <label className="field-label">Part CA soumise (%)</label>
              <input type="number" min={0} max={100} disabled={!peutModifier} value={form.partCaSoumise} onChange={(e) => setForm({ ...form, partCaSoumise: Number(e.target.value) })} className="input" />
            </div>
          </div>

          <div>
            <label className="field-label">Règle de rattachement des charges fournisseurs</label>
            <select
              disabled={!peutModifier}
              value={form.methodeChargesFournisseurs}
              onChange={(e) => setForm({ ...form, methodeChargesFournisseurs: e.target.value as MethodeChargesFournisseurs })}
              className="input"
            >
              <option value="decaissement">Décaissement (règlements uniquement — évite le double comptage)</option>
              <option value="engagement">Engagement (factures uniquement — évite le double comptage)</option>
            </select>
          </div>

          {peutModifier && (
            <div className="pt-2 flex justify-end">
              <button type="submit" className="btn-primary">
                <Save className="h-4 w-4" /> Enregistrer les paramètres
              </button>
            </div>
          )}
        </div>
      </form>

      {/* Catégories de dépenses */}
      <div className="card card-pad space-y-3">
        <h2 className="font-display text-base font-bold text-ink">Catégories de dépenses</h2>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <span key={c.id} className="rounded-full border border-line bg-surface-muted px-3 py-1 text-xs font-semibold text-ink">
              {c.libelle}
            </span>
          ))}
        </div>
        {peutModifier && (
          <form onSubmit={ajouterCategorie} className="flex gap-2 max-w-md">
            <input
              type="text"
              value={nouvelleCat}
              onChange={(e) => setNouvelleCat(e.target.value)}
              placeholder="Nouvelle catégorie…"
              className="input"
            />
            <button type="submit" className="btn-secondary">
              <Plus className="h-4 w-4" /> Ajouter
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
