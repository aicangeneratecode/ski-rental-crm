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
  assert.equal(freeProtection(4,[{...reserved,status:"ISSUED"}],c,c),2);
  assert.equal(freeProtection(4,[{...reserved,status:"RETURNED"}],a,b),4);
  assert.equal(isProtection("helmet"),false);
  assert.equal(isProtection("goggles"),false);
});
