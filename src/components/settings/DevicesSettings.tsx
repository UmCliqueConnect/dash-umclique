import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ExternalLink, Tv } from 'lucide-react';
import { listDevices, revokeDevice } from '@/services/pairingService';

export function DevicesSettings() {
  const qc = useQueryClient();
  const devices = useQuery({ queryKey: ['devices'], queryFn: listDevices, refetchInterval: 10_000 });
  const revoke = useMutation({
    mutationFn: revokeDevice,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['devices'] }),
  });

  return (
    <div className="py-2">
      <p className="mb-3 text-sm text-muted">
        Para parear uma TV, abra <a href="/tv" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline">/tv <ExternalLink size={12} /></a> no navegador da TV e leia o QR code com o celular.
      </p>
      {devices.isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : devices.data?.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted">
              <tr><th className="py-2 font-medium">Dispositivo</th><th className="font-medium">Pareado em</th><th className="font-medium">Último acesso</th><th className="font-medium">Aprovado por</th><th /></tr>
            </thead>
            <tbody>
              {devices.data.map((d) => (
                <tr key={d.id} className="border-t border-line">
                  <td className="py-3"><span className="inline-flex items-center gap-2 font-medium"><Tv size={16} className="text-primary" />{d.name}</span></td>
                  <td>{format(new Date(d.pairedAt), 'dd/MM/yyyy HH:mm')}</td>
                  <td>{format(new Date(d.lastSeenAt), 'dd/MM/yyyy HH:mm')}</td>
                  <td>{d.approvedBy}</td>
                  <td className="text-right">
                    <button
                      onClick={() => confirm(`Revogar o acesso de "${d.name}"?`) && revoke.mutate(d.id)}
                      className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/10"
                    >
                      Revogar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted">Nenhuma TV pareada.</p>
      )}
    </div>
  );
}
