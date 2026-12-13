using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Diagnostics;
using System.Web.Script.Serialization;
public class OrbitLayout {
  delegate bool Visitor(IntPtr h, IntPtr arg);
  [StructLayout(LayoutKind.Sequential)] struct Rect { public int x,y,r,b; }
  [DllImport("user32.dll")] static extern bool EnumWindows(Visitor cb, IntPtr arg);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h,int cmd);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h,int index);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h,out Rect rect);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h,int cmd);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int height,uint flags);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
  [DllImport("user32.dll")] static extern bool SystemParametersInfo(int action,int param,out Rect area,int update);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h,int key,out Rect rect,int size);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(int rights,bool inherit,uint pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr p);
  [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr p,int flags,StringBuilder path,ref int length);
  [DllImport("kernel32.dll",CharSet=CharSet.Unicode,ExactSpelling=true)] static extern int GetApplicationUserModelId(IntPtr p,ref int size,StringBuilder id);
  static Dictionary<IntPtr,uint> Windows() {
    var result = new Dictionary<IntPtr,uint>();
    EnumWindows(delegate(IntPtr h,IntPtr arg) {
      uint pid;
      if(IsWindowVisible(h) && GetWindow(h,4)==IntPtr.Zero && (GetWindowLong(h,-20)&128)==0 &&
         GetWindowThreadProcessId(h,out pid)!=0) result[h]=pid;
      return true;
    },IntPtr.Zero);
    return result;
  }
  static bool Matches(uint pid,string path,string store) {
    IntPtr p=OpenProcess(4096,false,pid);
    if(p==IntPtr.Zero) return false;
    try {
      int len=4096;
      var buffer=new StringBuilder(len);
      if(!String.IsNullOrEmpty(store))
        return GetApplicationUserModelId(p,ref len,buffer)==0 && String.Equals(store,buffer.ToString(),StringComparison.OrdinalIgnoreCase);
      return QueryFullProcessImageName(p,0,buffer,ref len) && String.Equals(path,buffer.ToString(),StringComparison.OrdinalIgnoreCase);
    } finally { CloseHandle(p); }
  }

  public class Zone { public int x,y,w,h; }
  public class Request {
    public int id, snapshot;
    public string action, path, store;
    public bool reuse;
    public Zone zone;
  }
  class Snapshot {
    public readonly Dictionary<IntPtr,uint> prior = Windows();
    public readonly IntPtr foreground = GetForegroundWindow();
  }
  readonly Dictionary<int,Snapshot> snapshots = new Dictionary<int,Snapshot>();
  readonly Dictionary<IntPtr,uint> tiles = new Dictionary<IntPtr,uint>();
  static bool Resizable(IntPtr h) {
    return (GetWindowLong(h,-16) & 0x40000) != 0; // WS_THICKFRAME
  }
  static bool Current(IntPtr h,uint pid) {
    uint actual;
    return IsWindowVisible(h) && GetWindowThreadProcessId(h,out actual)!=0 && actual==pid;
  }
  static int Scale(int pos,int length) { return (int)Math.Round(pos*length/1000.0); }
  string Place(IntPtr h,uint pid,Zone z) {
    Rect area;
    if(!SystemParametersInfo(48,0,out area,0)) return "unavailable";
    if(IsZoomed(h) || IsIconic(h)) {
      ShowWindowAsync(h,9);
      for(int i=0;i<24 && (IsZoomed(h)||IsIconic(h));i++) Thread.Sleep(15);
    }
    int width=area.r-area.x, tall=area.b-area.y;
    int l=area.x+Scale(z.x,width), t=area.y+Scale(z.y,tall);
    int r=area.x+Scale(z.x+z.w,width), b=area.y+Scale(z.y+z.h,tall);
    Rect frame=new Rect();
    for(int pass=0;pass<3;pass++) {
      Rect raw;
      if(!Current(h,pid) || !GetWindowRect(h,out raw)) return "missing";
      if(DwmGetWindowAttribute(h,9,out frame,16)!=0) frame=raw;
      int left=l+raw.x-frame.x, top=t+raw.y-frame.y;
      if(!SetWindowPos(h,IntPtr.Zero,left,top,r+raw.r-frame.r-left,b+raw.b-frame.b-top,0x4010)) return "blocked";
      if(z.w==1000 && z.h==1000) {
        ShowWindowAsync(h,3);
        for(int i=0;i<24 && !IsZoomed(h);i++) Thread.Sleep(15);
        return IsZoomed(h) ? "ok" : "maximize";
      }
      Thread.Sleep(45+pass*45);
      if(DwmGetWindowAttribute(h,9,out frame,16)!=0 && !GetWindowRect(h,out frame)) return "missing";
      if(Math.Abs(frame.x-l)<4 && Math.Abs(frame.r-r)<4 && Math.Abs(frame.y-t)<4 && Math.Abs(frame.b-b)<4) {
        lock(tiles) tiles[h]=pid;
        return "ok";
      }
    }
    // A minimum size is a constraint on this zone, not a blanket app failure.
    if(frame.r-frame.x>r-l+4 || frame.b-frame.y>b-t+4)
      return "minimum:"+(frame.r-frame.x>r-l+4 ? frame.r-frame.x : 0)+":"+(frame.b-frame.y>b-t+4 ? frame.b-frame.y : 0);
    return "ignored";
  }
  string Arrange(Request request,Snapshot before) {
    SetThreadDpiAwarenessContext(new IntPtr(-4));
    var timer=Stopwatch.StartNew();
    IntPtr fixedWindow=IntPtr.Zero;
    uint fixedPid=0;
    while(timer.ElapsedMilliseconds<5000) {
      foreach(var item in Windows()) {
        var h=item.Key;
        uint pid=item.Value;
        if(before.prior.ContainsKey(h) && (!request.reuse || h==before.foreground || h!=GetForegroundWindow())) continue;
        lock(tiles) if(tiles.ContainsKey(h)) continue;
        if(!Matches(pid,request.path,request.store)) continue;
        if(!Resizable(h)) {
          fixedWindow=h;
          fixedPid=pid;
          continue;
        }
        Thread.Sleep(55);
        if(!Current(h,pid) || !Resizable(h)) continue;
        return Place(h,pid,request.zone);
      }
      // Give splash screens time to hand off to a resizable main window.
      if(timer.ElapsedMilliseconds>1600 && fixedWindow!=IntPtr.Zero &&
          Current(fixedWindow,fixedPid) && !Resizable(fixedWindow)) return "fixed";
      Thread.Sleep(timer.ElapsedMilliseconds<800 ? 35 : 95);
    }
    return "missing";
  }
  static string Inspect(Request request) {
    bool found=false;
    foreach(var item in Windows()) {
      if(!Matches(item.Value,request.path,request.store)) continue;
      if(Resizable(item.Key)) return "ok";
      found=true;
    }
    return found ? "fixed" : "unknown";
  }
  void RaiseTiles() {
    lock(tiles) foreach(var tile in tiles)
      if(Current(tile.Key,tile.Value) && !IsIconic(tile.Key))
        SetWindowPos(tile.Key,IntPtr.Zero,0,0,0,0,0x4013);
  }
  static void Reply(Request req,string result) {
    Console.WriteLine(req.id+" "+result);
  }
  void Dispatch(Request req) {
    switch(req.action) {
      case "capture":
        snapshots[req.id]=new Snapshot();
        break;
      case "place":
        Snapshot before=snapshots[req.snapshot];
        snapshots.Remove(req.snapshot);
        ThreadPool.QueueUserWorkItem(delegate {
          try { Reply(req,Arrange(req,before)); }
          catch { Reply(req,"unavailable"); }
        });
        return;
      case "inspect":
        Reply(req,Inspect(req));
        return;
      case "finish": RaiseTiles(); break;
      default: throw new ArgumentException();
    }
    Reply(req,"ok");
  }
  static void RunningPaths() {
    var paths=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    var buffer=new StringBuilder(32768);
    foreach(var process in Process.GetProcesses()) using(process) {
      var handle=OpenProcess(4096,false,(uint)process.Id);
      if(handle==IntPtr.Zero) continue;
      try {
        int length=buffer.Capacity;
        if(QueryFullProcessImageName(handle,0,buffer,ref length)) paths.Add(buffer.ToString());
      } finally { CloseHandle(handle); }
    }
    Console.WriteLine(new JavaScriptSerializer().Serialize(paths));
  }
  public static void Main(string[] args) {
    Console.InputEncoding=new UTF8Encoding(false);
    Console.OutputEncoding=new UTF8Encoding(false);
    if(args.Length==1 && args[0]=="--paths") {
      RunningPaths();
      return;
    }
    var layout=new OrbitLayout();
    var json=new JavaScriptSerializer();
    string line;
    while((line=Console.ReadLine())!=null) {
      var req=json.Deserialize<Request>(line);
      try { layout.Dispatch(req); }
      catch { Reply(req,"unavailable"); }
    }
  }
}
