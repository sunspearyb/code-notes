//! Windows and macOS. The app owns both ends of the child's private pipes. The WebView
//! never needs a TCP listener, a different origin, or access to a shell.
use super::UserEvent;
use std::{
    io::{self, BufRead, BufReader, Write},
    process::{Command, Stdio},
    sync::mpsc::{self, Sender},
    thread,
};
use tao::event_loop::EventLoopProxy;

#[cfg(target_os = "macos")]
fn bundled(script: &str) -> io::Result<Command> {
    let exe = std::env::current_exe()?;
    let root = exe.parent().unwrap().parent().unwrap().join("Resources/AI");
    let mut command = Command::new(root.join("runtime/bin/python3"));
    command.args(["-I", "-B", "-S", "-u"]).arg(root.join("demo").join(script)).current_dir("/");
    Ok(command)
}

#[cfg(windows)]
fn bundled(script: &str) -> io::Result<Command> {
    use std::os::windows::process::CommandExt;
    let exe = std::env::current_exe()?;
    let root = exe.parent().unwrap().join("FadianAI");
    let mut command = Command::new(root.join("runtime/python.exe"));
    command.creation_flags(0x08000000) // CREATE_NO_WINDOW
        .args(["-I", "-B", "-S", "-X", "utf8", "-u"])
        .arg(root.join("demo").join(script))
        .env("FADIAN_WINDOWS_EXE", exe)
        .current_dir(&root);
    Ok(command)
}

// MCP clients launch this executable without starting a second GUI.
#[cfg(windows)]
pub fn run_mcp() -> ! {
    if let Ok(mut command) = bundled("native_mcp.py") {
        let status = command.args(std::env::args_os().skip(2).take(1))
            .stdin(Stdio::inherit()).stdout(Stdio::inherit()).stderr(Stdio::inherit()).status();
        if let Ok(exit) = status {
            std::process::exit(exit.code().unwrap_or(1));
        }
    }
    std::process::exit(1)
}

#[cfg(target_os = "macos")]
pub fn run_mcp() -> ! {
    use std::os::unix::process::CommandExt;
    if let Ok(mut command) = bundled("native_mcp.py") {
        command.args(std::env::args_os().skip(2).take(1));
        eprintln!("无法启动内置 MCP 服务：{}", command.exec());
    }
    std::process::exit(1)
}

pub fn start(proxy: EventLoopProxy<UserEvent>) -> io::Result<Sender<String>> {
    let mut child = bundled("native_service.py")?
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()?;
    let mut input = child.stdin.take().unwrap();
    let output = BufReader::new(child.stdout.take().unwrap());
    let (send, receive) = mpsc::channel::<String>();
    thread::spawn(move || {
        for message in receive {
            if writeln!(input, "{message}").is_err() {
                break;
            }
        }
    });
    thread::spawn(move || {
        for line in output.lines().map_while(Result::ok) {
            if proxy.send_event(UserEvent::Service(line)).is_err() {
                break;
            }
        }
        let _ = child.wait();
        let _ = proxy.send_event(UserEvent::Service(String::new()));
    });
    Ok(send)
}
