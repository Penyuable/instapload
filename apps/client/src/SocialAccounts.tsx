import React, {useState} from 'react';
import {Modal, Platform as OS, View} from 'react-native';
import * as Linking from 'expo-linking';
import {api, API_URL} from './api';
import type {Platform} from './model';
import type {Integrations} from './socialTypes';
import {Button, Card, colors, Icon, Pill, PlatformBadge, SectionHead, Txt, s} from './ui';

export function SocialAccounts({wide, integrations, online, refresh, notify, onSync}:{wide:boolean;integrations:Integrations;online:boolean;refresh:()=>Promise<unknown>;notify:(message:string)=>void;onSync:()=>Promise<void>}) {
  const [busy,setBusy]=useState<string|null>(null);const [removing,setRemoving]=useState<Platform|null>(null);
  async function connect(provider:Platform) {
    setBusy(provider);
    try {const result=await api.connect(provider);if(OS.OS==='web') window.location.assign(result.url);else await Linking.openURL(result.url);}
    catch(e){notify(e instanceof Error?e.message:'Tidak dapat membuka login resmi.');}
    finally{setBusy(null);}
  }
  async function disconnect() {
    if(!removing)return;setBusy(removing);
    try{const result=await api.disconnect(removing);setRemoving(null);await refresh();notify(result.notice);}
    catch(e){notify(e instanceof Error?e.message:'Gagal memutus koneksi.');}
    finally{setBusy(null);}
  }
  
  return <View style={{gap:20}}>
    <Card style={{backgroundColor:'#eeebfa',borderColor:'#e3dcf7'}}><View style={[s.row,{gap:13}]}><Icon name="shield" size={24} color={colors.purple}/><View style={{flex:1}}><Txt style={{fontWeight:'700',fontSize:16}}>Hubungkan akunmu melalui login resmi.</Txt><Txt style={{color:'#8b819f',fontSize:12,lineHeight:21,marginTop:6}}>Token hanya disimpan terenkripsi di backend. Data analytics diambil dari akun yang kamu izinkan; tidak ada data contoh atau koneksi simulasi.</Txt></View></View></Card>
    <View style={{flexDirection:wide?'row':'column',gap:18}}>{(['instagram','tiktok'] as Platform[]).map(provider=>{
      const account=integrations.accounts.find(a=>a.provider===provider);const config=integrations.providers.find(p=>p.id===provider);
      return <Card key={provider} style={{flex:1,gap:18}}><View style={[s.row,{justifyContent:'space-between'}]}><PlatformBadge platform={provider}/><Pill color={account?colors.green:colors.muted} bg={account?'#eaf7f1':colors.bg}>{account?'Terhubung':'Belum terhubung'}</Pill></View>
        <Txt style={{fontSize:20,fontWeight:'700'}}>{account?.username || (provider==='instagram'?'Instagram profesional':'TikTok kreator')}</Txt>
        <Txt style={{color:colors.muted,fontSize:12,lineHeight:21}}>{provider==='instagram'?'Login Instagram Business/Creator untuk membaca insights dan mempublikasikan JPEG atau Reels.':'Login TikTok untuk membaca video publik dan mempublikasikan video dengan pilihan privasimu.'}</Txt>
        {!config?.available&&<View style={{padding:15,backgroundColor:'#fff7e8',borderRadius:10,gap:8}}><Txt style={{fontSize:12,fontWeight:'600',color:'#a08045'}}>Konfigurasi backend belum lengkap</Txt><Txt style={{fontSize:11,color:'#a08045',lineHeight:20}}>{!online?'Jalankan backend Rust terlebih dahulu.':config?.missing.length?config.missing.join('\n'):'Muat ulang status integrasi.'}</Txt><Txt style={{fontSize:10,color:'#a08045',lineHeight:18}}>Isi services/api/.env mengikuti docs/INTEGRATIONS.md, lalu restart backend. Secret tidak perlu dikirim ke chat.</Txt></View>}
        <Button label={account?'Hubungkan ulang':'Hubungkan akun'} icon="link" disabled={!online||!config?.available||busy!==null} loading={busy===provider} onPress={()=>connect(provider)}/>
        {account&&<><Txt style={{fontSize:11,color:colors.muted,lineHeight:19}}>Sinkronisasi terakhir: {account.synced_at?new Date(account.synced_at).toLocaleString('id-ID'):'Belum disinkronkan'}</Txt>{account.sync_error&&<Txt style={{fontSize:11,color:'#bd6b55',lineHeight:19}}>{account.sync_error}</Txt>}<Button small label="Putuskan koneksi" variant="ghost" icon="link" disabled={busy!==null||integrations.syncing} onPress={()=>setRemoving(provider)}/></>}
      </Card>;
    })}</View>
    <Card><SectionHead title="Sinkronisasi analytics" subtitle="Muat akumulasi metrik asli dari konten akun. Nilai yang tidak disediakan platform ditandai tidak tersedia." action={<Button label={integrations.syncing?'Sedang sinkron...':'Sinkronkan sekarang'} icon="refresh-cw" loading={integrations.syncing} disabled={!online||!integrations.accounts.length||integrations.syncing} onPress={onSync}/>}/><Txt style={{fontSize:11,lineHeight:20,color:colors.muted}}>TikTok Display API menyediakan video publik; metrik simpan tidak disediakan. Instagram insights bergantung izin dan jenis media. Filter tanggal mengacu tanggal unggah, bukan tanggal terjadinya views.</Txt></Card>
    <Card><SectionHead title="Status aplikasi"/><View style={{gap:14}}>{[['Sumber data','API resmi akun terhubung'],['Akun terhubung',String(integrations.accounts.length)],['Backend API',API_URL],['Penyimpanan token','Token vault terenkripsi di backend'],['Publikasi','Dikirim hanya setelah persetujuan eksplisit']].map(([label,value])=><View key={label} style={[s.row,{justifyContent:'space-between',gap:10,flexWrap:'wrap'}]}><Txt style={{fontSize:12,color:colors.muted}}>{label}</Txt><Txt style={{fontSize:12}}>{value}</Txt></View>)}</View></Card>
    <Modal visible={removing!==null} transparent animationType="fade" onRequestClose={()=>{if(!busy)setRemoving(null);}}><View style={{flex:1,padding:20,backgroundColor:'#181c3a65',alignItems:'center',justifyContent:'center'}}><Card style={{maxWidth:440,width:'100%',gap:18}}><Txt style={{fontSize:19,fontWeight:'700'}}>Putuskan koneksi akun?</Txt><Txt style={{fontSize:12,color:colors.muted,lineHeight:21}}>Token dan cache analytics akun ini akan dihapus dari workspace. Aplikasi juga akan mencoba mencabut izin pada provider. Draft dan konten yang sudah terbit tetap ada.</Txt><View style={[s.row,{justifyContent:'flex-end',gap:8}]}><Button label="Batal" variant="secondary" disabled={busy!==null} onPress={()=>setRemoving(null)}/><Button label="Putuskan" variant="danger" loading={busy!==null} onPress={disconnect}/></View></Card></View></Modal>
  </View>;
}
