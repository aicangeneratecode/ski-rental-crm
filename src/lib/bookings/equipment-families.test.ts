import assert from "node:assert/strict";
import test from "node:test";
import { freeProtection, isProtection } from "@/lib/equipment/protection";
import { firstAvailableUnit, groupEquipmentFamilies } from "./equipment-families";
import type { BookingEquipment } from "./types";

const make = (id:string,code:string,size:string,status:"READY"|"MAINTENANCE"|"ARCHIVED"="READY",dailyRate=2000):BookingEquipment => ({
  id,code,name:"Atomic Redster",size,tariff:"ski-premium",dailyRate,status,reservations:[],
});

test("group the same model and size without conflating sizes or prices",()=>{
  const result=groupEquipmentFamilies([
    make("a","A-01","170"),
    make("b","A-02","170"),
    make("c","A-03","175"),
    make("d","A-04","170","READY",2200),
  ]);
  assert.equal(result.length,3);
  assert.deepEqual(result.map(x=>x.units.length).sort(),[1,1,2]);
});

test("choose next free matching unit without selecting maintenance, reserved or selected units",()=>{
  const family=groupEquipmentFamilies([
    make("a","A-01","170","MAINTENANCE"),
    make("b","A-02","170"),
    make("c","A-03","170"),
    make("d","A-04","170"),
  ])[0];
  assert.equal(firstAvailableUnit(family,new Set(["c"]),item=>item.id==="b")?.id,"d");
  assert.equal(firstAvailableUnit(family,new Set(["c","d"]),item=>item.id==="b"),undefined);
});

test("ski and board lengths take priority over model name and price", () => {
  for (const tariff of ["ski-premium", "board-extreme"]) {
    const groups = groupEquipmentFamilies([
      {...make("a","A","173"), name:"Atomic", tariff},
      {...make("b","B","98 см"), name:"Z", tariff},
      {...make("c","C","159"), name:"Salomon", tariff},
    ]);
    assert.deepEqual(groups.map(item=>item.size), ["98 см","159","173"]);
  }
});

test("protection availability considers the busiest day, edits and unreturned gear", () => {
  const a="2027-01-01", b="2027-01-02", c="2027-01-03";
  const reserved={startDate:a,endDate:b,quantity:2,status:"RESERVED",bookingId:"one"};
  const next={...reserved,startDate:c,endDate:c,bookingId:"two"};
  assert.equal(freeProtection(4,[reserved,next],a,c),2);
  assert.equal(freeProtection(4,[reserved,{...next,startDate:b}],a,c),0);
  assert.equal(freeProtection(4,[reserved],b,c,"one"),4);
  assert.equal(freeProtection(4,[{...reserved,status:"ISSUED"}],c,c,undefined,c),2);
  assert.equal(freeProtection(4,[{...reserved,status:"RETURNED"}],a,b),4);
  assert.equal(isProtection("helmet"),false);
  assert.equal(isProtection("goggles"),false);
});

test("size sorting spans tariffs, accepts wide and decimal sizes and leaves unknowns last", () => {
  for (const kind of ["ski", "board"]) {
    const rows = ["165W", "—", "160 см", "99", "160,5", "160"].map((size,i)=>({
      ...make(String(i),String(i),size), tariff:kind+(i%2?"-premium":"-extreme"),
      name:["A","B","C","Z","E","Super 8"][i],
    }));
    assert.deepEqual(groupEquipmentFamilies(rows).map(f=>f.size),["99","160 см","160","160,5","165W","—"]);
    assert.deepEqual(groupEquipmentFamilies(rows,"sizeDesc").map(f=>f.size),["165W","160,5","160 см","160","99","—"]);
  }
});

test("switching model and rate order preserves duplicate units and keeps the source unchanged",()=>{
  const rows = [
    {...make("a","03","165"), name:"Z",dailyRate:1000},
    {...make("b","02","149"), name:"A",dailyRate:2000},
    {...make("c","01","149"), name:"A",dailyRate:2000},
  ];
  for(const sort of ["nameAsc","nameDesc","priceAsc","priceDesc"] as const){
    const result=groupEquipmentFamilies(rows,sort);
    assert.deepEqual(result.map(f=>f.name), sort==="nameAsc"||sort==="priceDesc"?["A","Z"]:["Z","A"]);
    assert.equal(firstAvailableUnit(result.find(f=>f.name==="A")!,new Set(["c"]),()=>false)?.id,"b");
  }
  assert.deepEqual(rows.map(r=>r.code),["03","02","01"]);
});

test("issued knee pads due before a future booking count only when overdue", () => {
  const rows = [
    { status: "ISSUED", startDate: "2026-12-17", endDate: "2026-12-21", quantity: 1 },
    { status: "RESERVED", startDate: "2026-12-18", endDate: "2026-12-26", quantity: 1 },
    { status: "RESERVED", startDate: "2026-12-29", endDate: "2027-01-02", quantity: 2 },
  ];
  const available = (today: string) =>
    freeProtection(4, rows, "2026-12-31", "2027-01-04", undefined, today);
  assert.equal(available("2026-12-18"), 2);
  assert.equal(available("2026-12-21"), 2);
  assert.equal(available("2026-12-22"), 1);
});
