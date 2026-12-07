import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { AppLapakClient } from '../../sdk/AppLapakClient';
import { NotaManisApp } from '../components/embedded/NotaManisApp';
import {
  AnggaranPintarApp,
  FokusTaktisApp,
  KanvasKueApp,
  KuisCepatApp,
  PixelPastryApp,
} from '../components/embedded/OtherApps';

export function EmbeddedAppPage() {
  const { slug = 'notamanis' } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [isFull, setIsFull] = useState(false);

  const client = useMemo(
    () =>
      new AppLapakClient({
        appSlug: slug,
        token,
      }),
    [slug, token]
  );

  useEffect(() => {
    let mounted = true;
    void client.init().then((res) => {
      if (mounted) {
        setIsFull(res.valid && res.isFull);
      }
    });
    return () => {
      mounted = false;
      client.destroy();
    };
  }, [client]);

  switch (slug) {
    case 'notamanis':
      return <NotaManisApp client={client} isFull={isFull} />;
    case 'kanvaskue':
      return <KanvasKueApp client={client} isFull={isFull} />;
    case 'fokustaktis':
      return <FokusTaktisApp client={client} isFull={isFull} />;
    case 'kuiscepat':
      return <KuisCepatApp client={client} isFull={isFull} />;
    case 'pixelpastry':
      return <PixelPastryApp client={client} isFull={isFull} />;
    case 'anggaranpintar':
      return <AnggaranPintarApp client={client} isFull={isFull} />;
    default:
      return <NotaManisApp client={client} isFull={isFull} />;
  }
}
