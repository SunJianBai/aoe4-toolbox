// Supplementary Ghidra pass over exact PE unwind function boundaries.
// Output is decompiler pseudocode, not recovered Rust source.
import ghidra.app.script.GhidraScript;
import ghidra.app.decompiler.*;
import ghidra.app.cmd.disassemble.DisassembleCommand;
import ghidra.program.model.address.*;
import ghidra.program.model.listing.*;
import ghidra.program.model.symbol.SourceType;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;

public class TargetedDecompile extends GhidraScript {
  public void run() throws Exception {
    String[][] targets={
      {"14042d8b0","1404309e7","timer_watch"},
      {"1404f6b90","1404fb0ff","matchup_roster"},
      {"1408366e0","140836788","timer_timestamp_regex"},
      {"1408367d0","140836878","timer_pause_regex"},
      {"1404fee10","1404ff456","overlay_create_1404fee10"},
      {"1403df160","1403e0cea","hotkeys_1403df160"},
      {"1403fe1a0","1404053b4","overlay_action_1403fe1a0"},
      {"1400bc150","1400bd77a","remote_1400bc150"},
      {"1400c4710","1400c65c4","remote_1400c4710"},
      {"14028aa60","14028bcba","remote_14028aa60"},
      {"140431a50","140435625","remote_140431a50"},
      {"140436810","140439579","remote_140436810"},
      {"14043aab0","14043def2","remote_14043aab0"},
      {"1404402b0","140443f14","remote_1404402b0"},
      {"1404ee690","1404f0f4c","remote_1404ee690"},
      {"1403f3630","1403f3ec3","overlay_action_1403f3630"},
      {"1404fc8b0","1404fcefa","overlay_action_1404fc8b0"},
      {"1404ff770","1404ffd77","overlay_action_1404ff770"},
      {"1403e2070","1403e343b","ipc_dispatch_1403e2070"},
      {"1404f4680","1404f4bf5","matchup_hotspot_1404f4680"},
      {"1403edd30","1403ee297","postgame_1403edd30"}
    };
    Path out=Paths.get(getScriptArgs()[0]);Files.createDirectories(out);
    DecompInterface dec=new DecompInterface();dec.openProgram(currentProgram);
    for(String[] t:targets){
      Address start=toAddr(t[0]),end=toAddr(t[1]);
      AddressSet body=new AddressSet(start,end);
      new DisassembleCommand(start,body,true).applyTo(currentProgram,monitor);
      Function f=currentProgram.getFunctionManager().getFunctionAt(start);
      if(f==null)f=currentProgram.getFunctionManager().createFunction("recovered_"+t[2],start,body,SourceType.ANALYSIS);
      else f.setBody(body);
      if(f==null){println("NO_FUNCTION "+t[0]);continue;}
      DecompileResults r=dec.decompileFunction(f,20,monitor);
      String text="/* Supplementary targeted decompilation. Original PE unwind range: "+t[0]+"-"+t[1]+". No whole-program autoanalysis. */\n";
      text+=r.decompileCompleted()?r.getDecompiledFunction().getC():"/* Failed: "+r.getErrorMessage()+" */";
      Files.writeString(out.resolve(t[2]+".c"),text,StandardCharsets.UTF_8);
      println("EXPORTED "+t[2]+" "+r.decompileCompleted());
    }
    dec.dispose();
  }
}
