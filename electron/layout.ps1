# One short-lived helper per workspace. Only move a window belonging to the
# requested executable or Store app. Never guess from titles or tab contents.
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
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
  Dictionary<IntPtr,uint> prior, tiles=new Dictionary<IntPtr,uint>();
  IntPtr foreground;
  Rect area;
  public OrbitLayout() {
    SetThreadDpiAwarenessContext(new IntPtr(-4));
    if(!SystemParametersInfo(48,0,out area,0)) throw new Exception("No work area");
  }
  public void Capture() {
    prior=Windows();
    foreground=GetForegroundWindow();
  }
  static int Scale(int pos,int length) { return (int)Math.Round(pos*length/1000.0); }
  bool Place(IntPtr h,uint pid,int x,int y,int w,int height) {
    if(IsZoomed(h) || IsIconic(h)) {
      ShowWindowAsync(h,9);
      for(int i=0;i<30 && (IsZoomed(h)||IsIconic(h));i++) Thread.Sleep(20);
    }
    int width=area.r-area.x, tall=area.b-area.y;
    int l=area.x+Scale(x,width), t=area.y+Scale(y,tall);
    int r=area.x+Scale(x+w,width), b=area.y+Scale(y+height,tall);
    for(int pass=0;pass<3;pass++) {
      Rect raw,frame;
      if(!GetWindowRect(h,out raw)) return false;
      if(DwmGetWindowAttribute(h,9,out frame,16)!=0) frame=raw;
      int left=l+raw.x-frame.x, top=t+raw.y-frame.y;
      if(!SetWindowPos(h,IntPtr.Zero,left,top,r+raw.r-frame.r-left,b+raw.b-frame.b-top,0x4010)) return false;
      Thread.Sleep(80);
      if(w==1000 && height==1000) {
        ShowWindowAsync(h,3);
        for(int i=0;i<15 && !IsZoomed(h);i++) Thread.Sleep(25);
        return IsZoomed(h);
      }
      tiles[h]=pid;
      if(DwmGetWindowAttribute(h,9,out frame,16)!=0 && !GetWindowRect(h,out frame)) return false;
      if(Math.Abs(frame.x-l)<4 && Math.Abs(frame.r-r)<4 && Math.Abs(frame.y-t)<4 && Math.Abs(frame.b-b)<4) return true;
    }
    return false;
  }
  public bool Arrange(string path,string store,bool reuse,int x,int y,int w,int height) {
    for(int i=0;i<65;i++) {
      var now=Windows();
      foreach(var item in now) {
        var h=item.Key;
        uint pid=item.Value;
        if(prior.ContainsKey(h) && (!reuse || i<8 || h==foreground || h!=GetForegroundWindow())) continue;
        if(tiles.ContainsKey(h) || !Matches(pid,path,store)) continue;
        Thread.Sleep(180);
        uint check;
        if(!IsWindowVisible(h) || GetWindowThreadProcessId(h,out check)==0 || check!=pid) continue;
        return Place(h,pid,x,y,w,height);
      }
      Thread.Sleep(90);
    }
    return false;
  }
  public void RaiseTiles() {
    foreach(var tile in tiles) {
      uint pid;
      if(GetWindowThreadProcessId(tile.Key,out pid)!=0 && pid==tile.Value && !IsIconic(tile.Key))
        SetWindowPos(tile.Key,IntPtr.Zero,0,0,0,0,0x4013);
    }
  }
}
'@
$layout = [OrbitLayout]::new()
while ($null -ne ($line = [Console]::ReadLine())) {
  $request = ConvertFrom-Json -InputObject $line
  $ok = $true
  switch ($request.action) {
    'capture' { $layout.Capture() }
    'place' {
      $z = $request.zone
      $ok = $layout.Arrange($request.path,$request.store,$request.reuse,$z.x,$z.y,$z.w,$z.h)
    }
    'finish' { $layout.RaiseTiles() }
    default { $ok = $false }
  }
  [Console]::WriteLine([int]$ok)
}
