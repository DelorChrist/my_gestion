import { useMemo, useState } from 'react';
import { History, Paperclip, Plus, Truck } from 'lucide-react';
import type { FactureFournisseur } from '@/domain';
import { KpiCard3D } from '@/components/cards3d/KpiCard3D';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type Colonne } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { situationFacture } from '@/lib/calculs';
import { aujourdhui } from '@/lib/dates';
import { formatDate, formatFCFA } from '@/lib/format';
import { dataSource } from '@/services';
import { useAppStore } from '@/store/useAppStore';

export function FournisseursPage() {
  const { factures, reglements, fournisseurs, comptes, operations, parametres, peut, executer } = useAppStore();
  const [fournFiltre, setFournFiltre] = useState('tous');
  const [modFac, setModFac] = useState(false);
  const [facRegler, setFacRegler] = useState<FactureFournisseur | null>(null);
  const [facHist, setFacHist] = useState<FactureFournisseur | null>(null);

  // Nouvelle facture
  const [fournId, setFournId] = useState(fournisseurs[0]?.id ?? '');
  const [reference, setReference] = useState('');
  const [dateFac, setDateFac] = useState(aujourdhui());
  const [montantDu, setMontantDu] = useState('');
  const [libelle, setLibelle] = useState('');
  const [justifFac, setJustifFac] = useState('');

  // Nouveau règlement
  const [dateReg, setDateReg] = useState(aujourdhui());
  const [montantReg, setMontantReg] = useState('');
  const [compteReg, setCompteReg] = useState(comptes.find((c) => c.type === 'banque')?.id ?? comptes[0]?.id ?? '');
  const [obsReg, setObsReg] = useState('');
  const [justifReg, setJustifReg] = useState('');

  const nomFourn = (id: string) => fournisseurs.find((f) => f.id === id)?.nom ?? id;
  const nomCompte = (id: string) => comptes.find((c) => c.id === id)?.nom ?? id;

  const lignes = useMemo(
    () =>
      factures
        .filter((f) => (fournFiltre === 'tous' ? true : f.fournisseurId === fournFiltre))
        .map((f) => ({ facture: f, sit: situationFacture(f, reglements, operations) })),
    [factures, reglements, operations, fournFiltre],
  );

  const totaux = useMemo(() => {
    const du = lignes.reduce((s, x) => s + x.facture.montantDu, 0);
    const regle = lignes.reduce((s, x) => s + x.sit.regle, 0);
    return { du, regle, reste: du - regle };
  }, [lignes]);

  const peutCreer = peut('depenses', 'creer');

  const creerFacture = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await executer(
      (uid) =>
        dataSource.creerFacture(
          {
            fournisseurId: fournId || fournisseurs[0]?.id || '',
            reference,
            date: dateFac,
            montantDu: Number(montantDu),
            libelle,
            justificatif: justifFac || undefined,
          },
          uid,
        ),
      'Facture fournisseur enregistrée.',
    );
    if (ok) {
      setModFac(false);
      setReference('');
      setMontantDu('');
      setLibelle('');
      setJustifFac('');
    }
  };

  const ouvrirReglement = (f: FactureFournisseur) => {
    const sit = situationFacture(f, reglements, operations);
    setFacRegler(f);
    setMontantReg(String(Math.max(0, sit.reste - sit.enAttente)));
    setObsReg('');
    setJustifReg('');
  };

  const creerReglement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facRegler) return;
    const ok = await executer(
      (uid) =>
        dataSource.creerReglement(
          {
            factureId: facRegler.id,
            date: dateReg,
            montant: Number(montantReg),
            compteId: compteReg,
            observation: obsReg || undefined,
            justificatif: justifReg || undefined,
          },
          uid,
        ),
      'Règlement fournisseur enregistré.',
    );
    if (ok) setFacRegler(null);
  };

  const colonnes: Colonne<(typeof lignes)[number]>[] = [
    {
      cle: 'fourn',
      titre: 'Fournisseur / Facture',
      rendu: ({ facture }) => (
        <div>
          <div className="font-semibold text-ink">{nomFourn(facture.fournisseurId)}</div>
          <div className="text-[11px] text-ink-soft">
            <span className="font-mono">{facture.reference}</span> • {formatDate(facture.date)} • {facture.libelle}
          </div>
        </div>
      ),
    },
    { cle: 'du', titre: 'Montant dû', align: 'right', triValeur: (x) => x.facture.montantDu, rendu: (x) => formatFCFA(x.facture.montantDu) },
    { cle: 'regle', titre: 'Réglé', align: 'right', triValeur: (x) => x.sit.regle, rendu: (x) => <span className="text-success font-semibold">{formatFCFA(x.sit.regle)}</span> },
    {
      cle: 'reste',
      titre: 'Reste à payer',
      align: 'right',
      triValeur: (x) => x.sit.reste,
      rendu: (x) => (
        <strong className={x.sit.reste > 0 ? 'text-danger' : 'text-success'}>
          {formatFCFA(x.sit.reste)}
        </strong>
      ),
    },
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: ({ sit }) =>
        sit.statut === 'soldee' ? (
          <Badge ton="success">Soldée</Badge>
        ) : sit.statut === 'partielle' ? (
          <Badge ton="warning">Paiement partiel</Badge>
        ) : (
          <Badge ton="danger">Non réglée</Badge>
        ),
    },
    {
      cle: 'actions',
      titre: 'Actions',
      align: 'right',
      rendu: ({ facture, sit }) => (
        <div className="flex justify-end gap-1.5">
          <button type="button" onClick={() => setFacHist(facture)} className="btn-secondary btn-sm" title="Historique des règlements">
            <History className="h-3.5 w-3.5" /> ({sit.reglements.length})
          </button>
          {peutCreer && sit.reste > 0 && (
            <button type="button" onClick={() => ouvrirReglement(facture)} className="btn-primary btn-sm">
              Régler
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold text-ink sm:text-2xl">Règlements fournisseurs</h1>
          <p className="text-xs text-ink-soft">
            Suivi des factures, paiements partiels, restes à payer et prévention du double comptage (méthode active :{' '}
            <strong>{parametres.methodeChargesFournisseurs === 'engagement' ? 'engagement' : 'décaissement'}</strong>).
          </p>
        </div>
        {peutCreer && (
          <button type="button" onClick={() => setModFac(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Nouvelle facture / dette
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard3D titre="Total dû" valeur={formatFCFA(totaux.du)} icone={Truck} />
        <KpiCard3D titre="Total réglé" valeur={formatFCFA(totaux.regle)} icone={Truck} ton="success" />
        <KpiCard3D titre="Reste à payer" valeur={formatFCFA(totaux.reste)} icone={Truck} ton={totaux.reste > 0 ? 'danger' : 'success'} />
      </div>

      <div className="card card-pad">
        <DataTable
          donnees={lignes}
          colonnes={colonnes}
          cleLigne={(x) => x.facture.id}
          recherche={(x, q) =>
            x.facture.reference.toLowerCase().includes(q) ||
            nomFourn(x.facture.fournisseurId).toLowerCase().includes(q) ||
            x.facture.libelle.toLowerCase().includes(q)
          }
          placeholderRecherche="Rechercher par fournisseur ou référence…"
          filtresSlot={
            <select value={fournFiltre} onChange={(e) => setFournFiltre(e.target.value)} className="input w-auto">
              <option value="tous">Tous les fournisseurs</option>
              {fournisseurs.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nom}
                </option>
              ))}
            </select>
          }
        />
      </div>

      <Modal ouvert={modFac} onFermer={() => setModFac(false)} titre="Nouvelle facture / dette fournisseur">
        <form onSubmit={creerFacture} className="space-y-3">
          <div>
            <label className="field-label">Fournisseur *</label>
            <select value={fournId} onChange={(e) => setFournId(e.target.value)} className="input">
              {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Référence facture *</label>
              <input type="text" required value={reference} onChange={(e) => setReference(e.target.value)} className="input" placeholder="Ex. LBX-2026-9001" />
            </div>
            <div>
              <label className="field-label">Date *</label>
              <input type="date" required value={dateFac} onChange={(e) => setDateFac(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Montant dû (FCFA) *</label>
              <input type="number" required min={1} value={montantDu} onChange={(e) => setMontantDu(e.target.value)} className="input" />
            </div>
            <div>
              <label className="field-label">Pièce jointe</label>
              <input type="text" value={justifFac} onChange={(e) => setJustifFac(e.target.value)} className="input" placeholder="facture.pdf" />
            </div>
          </div>
          <div>
            <label className="field-label">Libellé *</label>
            <input type="text" required value={libelle} onChange={(e) => setLibelle(e.target.value)} className="input" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModFac(false)} className="btn-secondary">Annuler</button>
            <button type="submit" className="btn-primary">Enregistrer</button>
          </div>
        </form>
      </Modal>

      <Modal
        ouvert={!!facRegler}
        onFermer={() => setFacRegler(null)}
        titre={`Règlement - ${facRegler?.reference ?? ''}`}
        sousTitre={facRegler ? `${nomFourn(facRegler.fournisseurId)} • Paiement partiel autorisé` : undefined}
      >
        {facRegler && (
          <form onSubmit={creerReglement} className="space-y-3">
            <div className="rounded-ctl border border-line bg-surface-muted p-3 text-xs">
              Reste à payer :{' '}
              <strong className="num text-danger">
                {formatFCFA(situationFacture(facRegler, reglements, operations).reste)}
              </strong>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="field-label">Date de paiement *</label>
                <input type="date" required value={dateReg} onChange={(e) => setDateReg(e.target.value)} className="input" />
              </div>
              <div>
                <label className="field-label">Montant réglé (FCFA) *</label>
                <input type="number" required min={1} value={montantReg} onChange={(e) => setMontantReg(e.target.value)} className="input" />
              </div>
            </div>
            <div>
              <label className="field-label">Compte utilisé *</label>
              <select value={compteReg} onChange={(e) => setCompteReg(e.target.value)} className="input">
                {comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </select>
            </div>
            <div>
              <label className="field-label">Preuve de paiement (nom de fichier)</label>
              <input type="text" value={justifReg} onChange={(e) => setJustifReg(e.target.value)} className="input" placeholder="virement_001.pdf" />
            </div>
            <div>
              <label className="field-label">Observation</label>
              <input type="text" value={obsReg} onChange={(e) => setObsReg(e.target.value)} className="input" placeholder="Ex. Acompte 50 % ou solde" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setFacRegler(null)} className="btn-secondary">Annuler</button>
              <button type="submit" className="btn-primary">Enregistrer le règlement</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        ouvert={!!facHist}
        onFermer={() => setFacHist(null)}
        titre={`Historique des règlements - ${facHist?.reference ?? ''}`}
      >
        {facHist && (
          <div className="space-y-2.5 text-xs">
            {situationFacture(facHist, reglements, operations).reglements.length === 0 ? (
              <p className="text-ink-soft">Aucun règlement enregistré pour cette facture.</p>
            ) : (
              situationFacture(facHist, reglements, operations).reglements.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-ctl border border-line bg-surface-muted p-3">
                  <div>
                    <div className="font-semibold text-ink">
                      {formatDate(r.date)} - {nomCompte(r.compteId)}
                    </div>
                    {r.observation && <div className="text-ink-soft">{r.observation}</div>}
                    {r.justificatif && (
                      <div className="mt-0.5 inline-flex items-center gap-1 text-primary">
                        <Paperclip className="h-3 w-3" /> {r.justificatif}
                      </div>
                    )}
                  </div>
                  <strong className="num text-sm text-success">{formatFCFA(r.montant)}</strong>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
