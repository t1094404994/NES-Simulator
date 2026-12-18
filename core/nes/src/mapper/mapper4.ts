import type {Mapper,CartridgeReader} from '../cartridge';
import {NametableType} from '../nametableType';

/**
 * iNES Mapper 4 — MMC3 / TxROM
 * PRG/CHR banking、mirroring、WRAM、扫描线 IRQ
 */
export class Mapper4 implements Mapper{
  private chRamPtr:ArrayBuffer;
  private chRamPtrUint8Array:Uint8Array;
  private rpgUint8Array:Uint8Array;
  private vromUint8Array:Uint8Array;
  private cartridge:CartridgeReader;
  public nametableMirror:number;

  public addRam:ArrayBuffer;
  public addRamDataView:Uint8Array;

  private bankSelect:number;
  protected bankRegs:number[];
  private prgMode:number;
  protected chrMode:number;
  /** 名称表由 CHR bank bit7 决定，忽略 $A000 镜像位（mapper 118） */
  protected chrNametable=false;
  private wramEnable:boolean;
  private wramWriteProtect:boolean;

  private irqLatch:number;
  private irqCounter:number;
  private irqReload:boolean;
  private irqEnable:boolean;
  private tryIrq:(()=>void)|null;
  private clearIrq:(()=>void)|null;

  private prgBankCount:number;
  private chrBankCount1k:number;
  private prgOffsets=new Uint32Array(4);
  private chrOffsets=new Uint32Array(8);
  /** 晶科泰 1MB MMC3：$5000 bit2 选择高 512KB；未写入前保持标准 MMC3 */
  private prgOuter:number;
  private useOuterBanking:boolean;

  constructor(cartridge:CartridgeReader,hasVrom:boolean){
    this.tryIrq=null;
    this.clearIrq=null;
    this.reset(cartridge,hasVrom);
  }

  public reset(_cartridge:CartridgeReader,hasVrom:boolean):void{
    if(!hasVrom){
      this.chRamPtr=new ArrayBuffer(8192);
      this.chRamPtrUint8Array=new Uint8Array(this.chRamPtr);
    }else{
      this.chRamPtr=null;
      this.chRamPtrUint8Array=null;
    }
    this.cartridge=_cartridge;
    this.rpgUint8Array=new Uint8Array(
      this.cartridge.cartridgeData,
      this.cartridge.programOffset,
      this.cartridge.romNum*16384
    );
    this.vromUint8Array=new Uint8Array(this.cartridge.cartridgeData,this.cartridge.vromOffset);

    this.addRam=new ArrayBuffer(0x2000);
    this.addRamDataView=new Uint8Array(this.addRam);

    this.bankSelect=0;
    this.bankRegs=[0,2,4,5,6,7,0,1];
    this.prgMode=0;
    this.chrMode=0;
    this.wramEnable=true;
    this.wramWriteProtect=false;
    this.irqLatch=0;
    this.irqCounter=0;
    this.irqReload=false;
    this.irqEnable=false;
    this.nametableMirror=NametableType.VIRTICAL;
    this.prgOuter=0;
    this.useOuterBanking=false;

    this.prgBankCount=Math.max(2,this.cartridge.romNum*2);
    this.chrBankCount1k=hasVrom?Math.max(8,this.cartridge.vromNum*8):8;
    this.updatePrgOffsets();
    this.updateChrOffsets();
  }

  public bindIrq(tryIrq:()=>void,clearIrq?:()=>void):void{
    this.tryIrq=tryIrq;
    this.clearIrq=clearIrq||null;
  }

  /**
   * MMC3 IRQ 计数器时钟。
   * 扫描线渲染器上应由 PPU 每条可见/预渲染扫描线调用一次（约 cycle 260），
   * 不可对每个 CHR 读都调用，否则会 IRQ 风暴（SMB3 表现为栈被推爆）。
   */
  public notifyA12Rise():void{
    if(this.irqCounter===0||this.irqReload){
      this.irqCounter=this.irqLatch;
    }else{
      this.irqCounter--;
    }
    this.irqReload=false;

    if(this.irqCounter===0&&this.irqEnable){
      this.tryIrq?.();
    }
  }

  private mapPrg8k(bank:number,offset:number):number{
    const b=((bank%this.prgBankCount)+this.prgBankCount)%this.prgBankCount;
    return b*0x2000+(offset&0x1fff);
  }

  private mapChr1k(bank:number,offset:number):number{
    const b=((bank%this.chrBankCount1k)+this.chrBankCount1k)%this.chrBankCount1k;
    return b*0x400+(offset&0x3ff);
  }

  /** 晶科泰：$5000=0/4 选择 512KB 窗口；标准 MMC3 不写此寄存器 */
  public cpuWriteExp(busAddress:number,value:number):void{
    if((busAddress&0xf000)!==0x5000){
      return;
    }
    this.useOuterBanking=true;
    this.prgOuter=(value&0x04)?0x40:0;
    this.updatePrgOffsets();
  }

  private effectivePrgBank(bank:number):number{
    if(this.useOuterBanking){
      return this.prgOuter|(bank&0x3f);
    }
    return bank;
  }

  private prgFixedLast():number{
    if(this.useOuterBanking){
      return this.prgOuter|0x3f;
    }
    return this.prgBankCount-1;
  }

  private prgFixedSecondLast():number{
    return this.prgFixedLast()-1;
  }

  private updatePrgOffsets():void{
    const last=this.prgFixedLast();
    const secondLast=this.prgFixedSecondLast();
    const banks=[
      this.prgMode===0?this.bankRegs[6]:secondLast,
      this.bankRegs[7],
      this.prgMode===0?secondLast:this.bankRegs[6],
      last,
    ];
    for(let i=0;i<4;i++){
      this.prgOffsets[i]=this.mapPrg8k(this.effectivePrgBank(banks[i]),0);
    }
  }

  private updateChrOffsets():void{
    for(let slot=0;slot<8;slot++){
      const logical=this.chrMode===0?slot:(slot+4)&7;
      const bank=logical<4
        ?this.bankRegs[logical>>1]+(logical&1)
        :this.bankRegs[logical-2];
      this.chrOffsets[slot]=this.mapChr1k(bank,0);
    }
  }

  public cpuReadRpg(busAddress:number):number{
    const slot=busAddress<0xa000?0:busAddress<0xc000?1:busAddress<0xe000?2:3;
    return this.rpgUint8Array[this.prgOffsets[slot]+(busAddress&0x1fff)];
  }

  public cpuWriteRpg(busAddress:number,value:number):void{
    const even=(busAddress&1)===0;
    if(busAddress<0xa000){
      if(even){
        this.bankSelect=value&7;
        this.prgMode=(value>>6)&1;
        this.chrMode=(value>>7)&1;
        this.updatePrgOffsets();
        this.updateChrOffsets();
      }else{
        let v=value;
        if(this.bankSelect===0||this.bankSelect===1){
          v&=0xfe; // 2KB CHR 窗口忽略最低位
        }
        // PRG：原版 MMC3 仅 6bit（≤512KB）。汉化/1MB 卡（如 dq-cn/ff3-cn）需要更高位，
        // 最终由 mapPrg8k 按 prgBankCount 取模，这里不再强行 & 0x3f。
        this.bankRegs[this.bankSelect]=v;
        if(this.bankSelect<6) this.updateChrOffsets();
        else this.updatePrgOffsets();
      }
    }else if(busAddress<0xc000){
      if(even){
        if(!this.chrNametable){
          this.nametableMirror=(value&1)
            ?NametableType.HORIZONTAL
            :NametableType.VIRTICAL;
        }
      }else{
        this.wramEnable=((value>>7)&1)===1;
        this.wramWriteProtect=((value>>6)&1)===1;
      }
    }else if(busAddress<0xe000){
      if(even){
        this.irqLatch=value;
      }else{
        this.irqReload=true;
      }
    }else if(even){
      // $E000：禁止 IRQ 并应答挂起中断
      this.irqEnable=false;
      this.clearIrq?.();
    }else{
      // $E001：允许 IRQ（不应答）
      this.irqEnable=true;
    }
  }

  public cpuReadAddRom(busAddress:number):number{
    if(!this.wramEnable){
      return 0;
    }
    return this.addRamDataView[busAddress-0x6000];
  }

  public cpuWriteAddRom(busAddress:number,value:number):void{
    if(!this.wramEnable||this.wramWriteProtect){
      return;
    }
    this.addRamDataView[busAddress-0x6000]=value;
  }

  public ppuReadPt(busAddress:number):number{
    // CHR ROM/RAM 都走 bank 映射；纯 CHR RAM 的汉化 MMC3 依赖此行为
    const addr=this.chrAddress(busAddress);
    if(this.cartridge.vromNum===0){
      return this.chRamPtrUint8Array[addr%this.chRamPtr.byteLength];
    }
    return this.vromUint8Array[addr];
  }

  public exportRegisters(): Uint8Array {
    const out = new Uint8Array(21);
    out[0] = this.bankSelect & 255;
    out[1] = this.prgMode & 255;
    out[2] = this.chrMode & 255;
    out[3] = this.wramEnable ? 1 : 0;
    out[4] = this.wramWriteProtect ? 1 : 0;
    out[5] = this.irqLatch & 255;
    out[6] = this.irqCounter & 255;
    out[7] = this.irqReload ? 1 : 0;
    out[8] = this.irqEnable ? 1 : 0;
    out[9] = this.prgOuter & 255;
    out[10] = this.useOuterBanking ? 1 : 0;
    out[11] = this.nametableMirror & 255;
    out[12] = this.chrNametable ? 1 : 0;
    for (let i = 0; i < 8; i += 1) out[13 + i] = this.bankRegs[i] & 255;
    return out;
  }

  public importRegisters(data: Uint8Array): void {
    if (data.length !== 21) throw new Error('invalid mapper state');
    this.bankSelect = data[0];
    this.prgMode = data[1];
    this.chrMode = data[2];
    this.wramEnable = data[3] !== 0;
    this.wramWriteProtect = data[4] !== 0;
    this.irqLatch = data[5];
    this.irqCounter = data[6];
    this.irqReload = data[7] !== 0;
    this.irqEnable = data[8] !== 0;
    this.prgOuter = data[9];
    this.useOuterBanking = data[10] !== 0;
    this.nametableMirror = data[11];
    this.chrNametable = data[12] !== 0;
    for (let i = 0; i < 8; i += 1) this.bankRegs[i] = data[13 + i];
    this.updatePrgOffsets();
    this.updateChrOffsets();
  }

  public exportChrRam(): Uint8Array | null { return this.chRamPtrUint8Array ? this.chRamPtrUint8Array.slice() : null; }
  public importChrRam(data: Uint8Array): void { this.chRamPtrUint8Array?.set(data.subarray(0, this.chRamPtrUint8Array.length)); }

  public ppuWritePt(busAddress:number,value:number):void{
    if(this.cartridge.vromNum===0){
      const addr=this.chrAddress(busAddress);
      this.chRamPtrUint8Array[addr%this.chRamPtr.byteLength]=value;
    }
  }

  private chrAddress(busAddress:number):number{
    const a=busAddress&0x1fff;
    return this.chrOffsets[a>>10]+(a&0x3ff);
  }
}
