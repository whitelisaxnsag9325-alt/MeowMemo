import { useRef, useState } from 'react';
import { Check, ChevronDown, Download, FileUp, RefreshCw, ShieldCheck } from 'lucide-react';
import { Candidate, installerReleaseUrl, Source } from '../utils/discovery';
import { formatDisplayUrl } from '../utils/storage';
import { Discovery } from '../utils/useDiscovery';

type Props = {
  source: Source;
  discovery: Discovery;
  onCollect: (items: Candidate[]) => void;
};

function PairCloud({ discovery }: Pick<Props, 'discovery'>) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const { checking, error: remoteError } = discovery.bySource.tencent;
  function connect(code: string) {
    setError('');
    void discovery.refresh('tencent', true, code);
  }
  return (
    <div className="discovery">
      <div className="discover-line"><strong>连接腾讯云</strong><ShieldCheck size={18} /></div>
      <p>此设备尚未配对。选择配对码文件或粘贴配对码后，可查看腾讯云项目并共享 GitHub 查询结果。</p>
      <input ref={file} type="file" accept=".txt,text/plain" hidden
        aria-label="腾讯云配对码文件" onChange={async (e) => {
          const input = e.currentTarget;
          const selected = input.files?.[0];
          input.value = '';
          if (!selected) return;
          if (selected.size > 256) return setError('请选择配对码 TXT 文件。');
          try { connect(await selected.text()); } catch { setError('无法读取文件，请粘贴配对码。'); }
        }} />
      <button type="button" className="btn-secondary" disabled={checking}
        onClick={() => file.current?.click()}><FileUp size={16} />
        {checking ? '正在验证…' : '选择配对码文件'}</button>
      <details>
        <summary>粘贴配对码</summary>
        <form className="pair-form" onSubmit={(event) => {
          event.preventDefault();
          connect(value);
          setValue('');
        }}>
          <input type="password" autoComplete="off" maxLength={120} className="form-input"
            placeholder="MM1 开头的配对码" aria-label="腾讯云配对码" value={value}
            onChange={(e) => setValue(e.target.value)} />
          <button type="submit" className="btn-prominent" disabled={checking || !value.trim()}>连接</button>
        </form>
      </details>
      {(error || remoteError) && <p role="alert">{error || remoteError}</p>}
    </div>
  );
}

export function DiscoveryPanel({source, discovery, onCollect}: Props) {
  const {pending, hidden, checking, checked, error, items, origin, slow} = discovery.bySource[source];
  const [confirming, setConfirming] = useState(false);
  if (source === 'tencent' && !discovery.paired) return <PairCloud discovery={discovery} />;
  const label = source === 'github' ? 'GitHub Pages 和安装包' : '腾讯云';
  const time = checked ? new Date(checked).toLocaleTimeString('zh-CN',
    { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
  const stamp = origin ? new Date(checked).toLocaleDateString('zh-CN', {
    month: 'numeric', day: 'numeric',
  }) + ' ' + time : '';
  return (
    <div className="discovery">
      <div className="discover-line">
        <strong>自动发现</strong>
        <button type="button" className="discover-link" aria-label={'检查' + label}
          disabled={checking} onClick={() => void discovery.refresh(source)}>
          <RefreshCw size={15} /> {checking ? '检查中…' : '立即检查'}
        </button>
      </div>
      <div className="discovery-mode">
        {source === 'tencent' ? (error ? '已保存配对码 · 连接异常' : '此设备已配对')
          : discovery.paired ? '通过腾讯云共享查询' : '本机查询 · 无需登录 GitHub'}
      </div>
      {source === 'github' && <p>{discovery.bySource.github.packagesCached
        ? '安装包清单暂未更新，仅显示已缓存的安装包。' : '安装包清单约每半小时检查一次。'}</p>}
      <p aria-live="polite" className="discover-status">
        {checked ? <>{origin ? origin + ' · ' + stamp : time + ' 检查'} · 共 {items.length} 项 · {pending.length ? pending.length + ' 项待收录' : '暂无新项目'}</>
          : checking ? '正在读取项目清单…' : !navigator.onLine ? '当前离线，联网后将重试。' : null}
      </p>
      {slow && <p>GitHub 剩余查询次数较少，已自动降低检查频率。</p>}
      {origin && <p>显示上次获取的公开项目，稍后自动检查更新。</p>}
      {error && <p role="alert">{error}</p>}
      {pending.length > 0 && (
        <details className="discover-list">
          <summary>查看 {pending.length} 个新项目 <ChevronDown size={16} /></summary>
          {pending.length > 1 && <button className="btn-prominent" type="button"
            onClick={() => onCollect(pending)}><Check size={16} />全部收录（{pending.length}）</button>}
          {pending.map((item) => {
            const releaseUrl = installerReleaseUrl(item.url);
            return (
              <div key={item.url} className="discover-item">
                <a href={releaseUrl ?? item.url} target="_blank" rel="noopener noreferrer">
                  <strong>{item.name}</strong>
                  <span>{releaseUrl ? '查看版本 · ' + formatDisplayUrl(item.url).path.split('/').at(-1) : item.url}</span>
                </a>
                <p>{item.description}</p>
                <div className="discover-line">
                  <button type="button" className="discover-link" onClick={() => discovery.ignore([item], true)}>忽略</button>
                  {releaseUrl && (
                    <a className="discover-link" href={item.url} target="_blank" rel="noopener noreferrer"
                      aria-label={'下载' + item.name}><Download size={15} aria-hidden="true" />下载</a>
                  )}
                  <button type="button" className="btn-secondary" onClick={() => onCollect([item])}>收录</button>
                </div>
              </div>
            );
          })}
        </details>
      )}
      {hidden.length > 0 && <button type="button" className="discover-link"
        onClick={() => discovery.ignore(hidden, false)}>重新显示已忽略的 {hidden.length} 项</button>}
      {source === 'tencent' && (confirming ? (
        <div className="discover-line">
          <button className="discover-link" type="button" onClick={() => setConfirming(false)}>取消</button>
          <button className="discover-link danger" type="button" onClick={() => {
            setConfirming(false);
            discovery.disconnect();
          }}>确认断开，保留项目</button>
        </div>
      ) : <button type="button" className="discover-link muted"
        onClick={() => setConfirming(true)}>断开连接</button>)}
    </div>
  );
}
