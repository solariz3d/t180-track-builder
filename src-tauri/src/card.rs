// card.rs: HOW MUCH OF THE GRAPHICS CARD'S MEMORY IS FREE, asked by the hub's page before it decides what to keep through a race (app/home/loading/loading.js KEEP). A page cannot ask
// this itself. Read only: the size of the card from DXGI, what every program together holds on it from Windows' own counters ("GPU Adapter Memory", the figure the Task Manager shows).
// The card is the one with the most memory of its own, which is the one the page draws on (it asks for the fast one). Whatever cannot be read is an error, never a guess: the page then keeps nothing.
use serde::Serialize;

#[derive(Serialize, Debug, Clone, Copy, PartialEq)]
pub struct CardMemory { pub total: u64, pub used: u64, pub free: u64 }   // bytes

/// a card as DXGI names it: the number Windows knows it by (high, low), and its own memory
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Card { pub luid: (u32, u32), pub total: u64 }

/// The fast card of `cards`, and what all programs hold on it by the counter's rows ("luid_0x<high>_0x<low>_phys_<n>", bytes). A card with several parts has a row for each.
pub fn free_of(cards: &[Card], rows: &[(String, i64)]) -> Result<CardMemory, String> {
    let card = cards.iter().filter(|c| c.total > 0).max_by_key(|c| c.total).ok_or("no graphics card with memory of its own")?;
    let name = format!("luid_0x{:08x}_0x{:08x}_", card.luid.0, card.luid.1);
    let mine: Vec<i64> = rows.iter().filter(|(n, _)| n.to_ascii_lowercase().starts_with(&name)).map(|(_, v)| *v).collect();
    if mine.is_empty() { return Err("Windows does not count this card's memory".into()); }
    if mine.iter().any(|v| *v < 0) { return Err("Windows gave no figure for this card's memory".into()); }
    let used = mine.iter().sum::<i64>() as u64;
    Ok(CardMemory { total: card.total, used, free: card.total.saturating_sub(used) })
}

#[tauri::command(async)]
pub fn card_memory() -> Result<CardMemory, String> { free_of(&win::cards()?, &win::held()?) }

#[cfg(not(windows))]
mod win {
    pub fn cards() -> Result<Vec<super::Card>, String> { Err("only on Windows".into()) }
    pub fn held() -> Result<Vec<(String, i64)>, String> { Err("only on Windows".into()) }
}

#[cfg(windows)]
mod win {
    use std::ffi::c_void;
    type Obj = *mut c_void;

    #[repr(C)]
    struct Guid(u32, u16, u16, [u8; 8]);
    const FACTORY1: Guid = Guid(0x770aae78, 0xf26f, 0x4dba, [0xa8, 0x29, 0x25, 0x3c, 0x83, 0xd1, 0xb3, 0x87]);
    #[repr(C)]
    struct Desc1 { name: [u16; 128], ids: [u32; 4], video: usize, system: usize, shared: usize, luid_low: u32, luid_high: i32, flags: u32 }
    const SOFTWARE: u32 = 2;
    // the places of the functions in the two objects' tables: three of IUnknown (Release is the third), four of IDXGIObject, then their own in the header's order (dxgi.h)
    const RELEASE: usize = 2;
    const ENUM_ADAPTERS1: usize = 12;
    const GET_DESC1: usize = 10;

    #[link(name = "dxgi")]
    extern "system" { fn CreateDXGIFactory1(id: *const Guid, out: *mut Obj) -> i32; }
    unsafe fn slot(o: Obj, n: usize) -> *const c_void { *(*(o as *const *const *const c_void)).add(n) }
    struct Held(Obj);   // let go of when it goes out of use, on every way out
    impl Drop for Held { fn drop(&mut self) { unsafe { let f: unsafe extern "system" fn(Obj) -> u32 = std::mem::transmute(slot(self.0, RELEASE)); f(self.0); } } }

    pub fn cards() -> Result<Vec<super::Card>, String> {
        let mut out = Vec::new();
        unsafe {
            let mut f: Obj = std::ptr::null_mut();
            let r = CreateDXGIFactory1(&FACTORY1, &mut f);
            if r < 0 || f.is_null() { return Err(format!("the graphics cards could not be listed ({r:#x})")); }
            let f = Held(f);
            let next: unsafe extern "system" fn(Obj, u32, *mut Obj) -> i32 = std::mem::transmute(slot(f.0, ENUM_ADAPTERS1));
            for i in 0..16 {
                let mut a: Obj = std::ptr::null_mut();
                if next(f.0, i, &mut a) < 0 || a.is_null() { break; }   // no more of them
                let a = Held(a);
                let read: unsafe extern "system" fn(Obj, *mut Desc1) -> i32 = std::mem::transmute(slot(a.0, GET_DESC1));
                let mut d: Desc1 = std::mem::zeroed();
                let r = read(a.0, &mut d);
                if r < 0 { return Err(format!("a graphics card could not be read ({r:#x})")); }
                if d.flags & SOFTWARE == 0 { out.push(super::Card { luid: (d.luid_high as u32, d.luid_low), total: d.video as u64 }); }
            }
        }
        Ok(out)
    }

    #[repr(C)]
    struct Row { name: *const u16, status: u32, value: i64 }
    const LARGE: u32 = 0x400;
    const MORE_DATA: u32 = 0x8000_07D2;
    #[link(name = "pdh")]
    extern "system" {
        fn PdhOpenQueryW(source: *const u16, user: usize, query: *mut Obj) -> u32;
        fn PdhAddEnglishCounterW(query: Obj, path: *const u16, user: usize, counter: *mut Obj) -> u32;   // English: the counters' names are translated with Windows
        fn PdhCollectQueryData(query: Obj) -> u32;
        fn PdhGetFormattedCounterArrayW(counter: Obj, format: u32, bytes: *mut u32, count: *mut u32, rows: *mut Row) -> u32;
        fn PdhCloseQuery(query: Obj) -> u32;
    }
    struct Query(Obj);
    impl Drop for Query { fn drop(&mut self) { unsafe { PdhCloseQuery(self.0); } } }

    /// every card's row of the counter, in bytes; -1 for one that holds no valid figure
    pub fn held() -> Result<Vec<(String, i64)>, String> {
        let ok = |r: u32, what: &str| if r == 0 { Ok(()) } else { Err(format!("{what} ({r:#x})")) };
        let path: Vec<u16> = "\\GPU Adapter Memory(*)\\Dedicated Usage\0".encode_utf16().collect();
        unsafe {
            let mut q: Obj = std::ptr::null_mut();
            ok(PdhOpenQueryW(std::ptr::null(), 0, &mut q), "Windows' counters did not open")?;
            let q = Query(q);
            let mut c: Obj = std::ptr::null_mut();
            ok(PdhAddEnglishCounterW(q.0, path.as_ptr(), 0, &mut c), "Windows has no counter of the card's memory")?;
            ok(PdhCollectQueryData(q.0), "the card's memory was not counted")?;
            let (mut bytes, mut count) = (0u32, 0u32);
            let r = PdhGetFormattedCounterArrayW(c, LARGE, &mut bytes, &mut count, std::ptr::null_mut());
            if r != MORE_DATA { ok(r, "the card's memory was not told")?; return Ok(Vec::new()); }
            let mut buf = vec![0u64; bytes as usize / 8 + 1];   // the rows first and their names behind them, in one piece, on an 8-byte boundary
            let rows = buf.as_mut_ptr() as *mut Row;
            ok(PdhGetFormattedCounterArrayW(c, LARGE, &mut bytes, &mut count, rows), "the card's memory was not told")?;
            Ok(std::slice::from_raw_parts(rows, count as usize).iter().map(|r| {
                let mut n = 0; while *r.name.add(n) != 0 { n += 1; }
                (String::from_utf16_lossy(std::slice::from_raw_parts(r.name, n)), if r.status <= 1 { r.value } else { -1 })
            }).collect())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const GB: u64 = 1 << 30;
    fn rows(l: &[(&str, i64)]) -> Vec<(String, i64)> { l.iter().map(|(n, v)| (n.to_string(), *v)).collect() }

    #[test]
    fn what_is_free_is_the_fast_cards_own_memory_less_what_every_program_holds_on_it() {
        let cards = [Card { luid: (0, 0xA1), total: GB / 8 }, Card { luid: (0, 0xC1A2), total: 16 * GB }];
        let r = free_of(&cards, &rows(&[("luid_0x00000000_0x000000A1_phys_0", 7), ("luid_0x00000000_0x0000C1A2_phys_0", 5 * GB as i64)])).unwrap();
        assert_eq!(r, CardMemory { total: 16 * GB, used: 5 * GB, free: 11 * GB });
    }
    #[test]
    fn more_held_than_the_card_has_is_nothing_free() {
        let r = free_of(&[Card { luid: (0, 1), total: GB }], &rows(&[("luid_0x00000000_0x00000001_phys_0", 2 * GB as i64)])).unwrap();
        assert_eq!(r.free, 0);
    }
    #[test]
    fn a_card_that_is_not_counted_or_not_there_is_an_error_and_never_a_figure() {
        let one = [Card { luid: (0, 1), total: GB }];
        assert!(free_of(&one, &rows(&[("luid_0x00000000_0x00000002_phys_0", 5)])).is_err(), "another card's row");
        assert!(free_of(&one, &[]).is_err(), "no row");
        assert!(free_of(&one, &rows(&[("luid_0x00000000_0x00000001_phys_0", -1)])).is_err(), "a row without a figure");
        assert!(free_of(&[], &rows(&[("luid_0x00000000_0x00000001_phys_0", 5)])).is_err(), "no card");
        assert!(free_of(&[Card { luid: (0, 1), total: 0 }], &rows(&[("luid_0x00000000_0x00000001_phys_0", 5)])).is_err(), "a card with none of its own");
    }
    /// needs a real card, so by hand: cargo test card -- --ignored --nocapture
    #[test]
    #[ignore]
    fn this_machines_card_answers() {
        let t = std::time::Instant::now(); let r = card_memory().unwrap();
        println!("{} MB in all, {} held, {} free, {} ms", r.total >> 20, r.used >> 20, r.free >> 20, t.elapsed().as_millis());
        assert!(r.used > 0 && r.used < r.total);
    }
}
