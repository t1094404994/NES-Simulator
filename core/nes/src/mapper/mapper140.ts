import type {Mapper,CartridgeReader} from '../cartridge';

/** iNES Mapper 140 — Jaleco JF-11：写 $6000–$7FFF，bit4–5 为 32KB PRG，bit0–1 为 8KB CHR */
export class Mapper140 implements Mapper{
  public handles6000=true;
  private rpgUint8Array:Uint8Array;
  private vromUint8Array:Uint8Array;
  private chRam:Uint8Array;
  public nametableMirror:number;
  private prgBank=0;
  private chrBank=0;
  private prgCount:number;
  private chrCount:number;

  constructor(cartridge:CartridgeReader,hasVrom:boolean){
    this.reset(cartridge,hasVrom);
  }

  public reset(cartridge:CartridgeReader,hasVrom:boolean):void{
    this.rpgUint8Array=new Uint8Array(cartridge.cartridgeData,cartridge.programOffset,cartridge.romNum*16384);
    this.prgCount=Math.max(1,cartridge.romNum>>1);
    this.prgBank=0;
    this.chrBank=0;
    if(!hasVrom){
      this.chRam=new Uint8Array(8192);
      this.vromUint8Array=null;
      this.chrCount=1;
    }else{
      this.chRam=null;
      this.vromUint8Array=new Uint8Array(cartridge.cartridgeData,cartridge.vromOffset);
      this.chrCount=Math.max(1,cartridge.vromNum);
    }
  }

  public cpuReadRpg(busAddress:number):number{
    const bank=this.prgBank%this.prgCount;
    return this.rpgUint8Array[bank*0x8000+(busAddress&0x7fff)];
  }

  public cpuWriteRpg(_busAddress:number,_value:number):void{
    //
  }

  public cpuReadAddRom(_busAddress:number):number{
    return 0;
  }

  public cpuWriteAddRom(_busAddress:number,value:number):void{
    this.prgBank=(value>>4)&0x03;
    this.chrBank=value&0x03;
  }

  public ppuReadPt(busAddress:number):number{
    if(!this.vromUint8Array){
      return this.chRam[busAddress&0x1fff];
    }
    const bank=this.chrBank%this.chrCount;
    return this.vromUint8Array[bank*0x2000+(busAddress&0x1fff)];
  }

  public ppuWritePt(busAddress:number,value:number):void{
    if(!this.vromUint8Array){
      this.chRam[busAddress&0x1fff]=value;
    }
  }

  public exportRegisters(): Uint8Array { return Uint8Array.of(this.prgBank & 255, this.chrBank & 255); }
  public importRegisters(data: Uint8Array): void {
    if (data.length !== 2) throw new Error('invalid mapper state');
    this.prgBank = data[0];
    this.chrBank = data[1];
  }
  public exportChrRam(): Uint8Array | null { return this.vromUint8Array ? null : this.chRam.slice(); }
  public importChrRam(data: Uint8Array): void { if (!this.vromUint8Array) this.chRam.set(data.subarray(0, this.chRam.length)); }
}
