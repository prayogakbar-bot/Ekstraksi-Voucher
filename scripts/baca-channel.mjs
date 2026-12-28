// Membaca daftar harga dari channel publik, lalu menyimpannya ke harga.json
import { writeFileSync } from 'node:fs';
import * as cheerio from 'cheerio';

const CHANNEL = 'productifyone';
const TAG = { b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u', s: 's', code: 'code', pre: 'pre' };
const aman = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Ubah HTML halaman publik menjadi format HTML yang diterima Bot API
const keTelegram = ($, el) => $(el).contents().map((_, n) => {
    if (n.type === 'text') return aman(n.data);
    if (n.name === 'br') return '\n';
    if ($(n).hasClass('emoji')) return $(n).text();
    const isi = keTelegram($, n);
    return TAG[n.name] ? `<${TAG[n.name]}>${isi}</${TAG[n.name]}>` : isi;
}).get().join('');

async function ambilPosts() {
    const posts = new Map();
    let before = '';
    for (let halaman = 0; halaman < 30; halaman++) {
        const res = await fetch(`https://t.me/s/${CHANNEL}${before && `?before=${before}`}`);
        if (!res.ok) throw new Error(`Channel tidak bisa dibuka (HTTP ${res.status})`);
        const $ = cheerio.load(await res.text());
        const ids = [];
        $('.tgme_widget_message[data-post]').each((_, m) => {
            const id = Number($(m).attr('data-post').split('/')[1]);
            ids.push(id);
            const el = $(m).find('.tgme_widget_message_text.js-message_text').last();
            const text = el.length ? keTelegram($, el).trim() : '';
            // Hanya ambil postingan berisi harga (mis. 6.660); menu link dilewati
            if (/\d\.\d{3}/.test(text)) posts.set(id, { id, text });
        });
        const tertua = Math.min(...ids);
        if (!ids.length || tertua <= 1 || tertua === before) break;
        before = tertua;
    }
    return { posts: [...posts.values()].sort((a, b) => a.id - b.id) };
}

const { posts } = await ambilPosts();
// Jangan timpa data lama kalau hasilnya kosong
if (!posts.length) throw new Error('Tidak ada daftar harga yang terbaca');
writeFileSync('harga.json', JSON.stringify({ posts }, null, 2));
console.log(`${posts.length} daftar harga tersimpan`);
