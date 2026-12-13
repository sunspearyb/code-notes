#!/usr/bin/env python3
"""Package a student edition with Xcode project and no signing secrets."""
from pathlib import Path
import argparse, hashlib, json, re, shutil, subprocess, plistlib, zipfile
here = Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument('--source', type=Path, required=True, help='纯净版根目录')
ap.add_argument('--output', type=Path, required=True, help='新的工程目录')
args = ap.parse_args()
root = args.output
if root.exists():
    raise SystemExit('请指定新的工程目录，以免覆盖已有工程。')
demo = args.source/'demo'
pages = sorted(demo.glob('法典笔记*.html'))
assert len(pages)==5
texts = {}
for page in pages:
    raw = page.read_text()
    match = re.search(r'<script id="content-data" type="application/json">(.*?)</script>',raw,re.S)
    obj = json.loads(match[1])
    if obj['edition']['name']!='clean' or obj.get('seedNotes') or obj.get('importedNotes'):
        raise ValueError('只能使用无私人笔记的纯净版')
    # Use the same pictured cards as the offline reader, without the teacher's overview.
    if obj['edition'].get('tarotDeck') is not False or len(obj['gameImages']['tarot'])!=len(obj['games']['tarot']['cards']):
        raise ValueError('请核对学生版的牌面图片及浏览权限')
    data = json.dumps(obj, ensure_ascii=False,separators=(',',':')).replace('</',r'<\/')
    name = 'index.html' if page.name=='法典笔记.html' else page.name
    texts[name] = raw[:match.start(1)]+data+raw[match.end(1):]
    assert '"'+name+'"' in (here/'Fadian.swift').read_text()
(root/'Books').mkdir(parents=True)
for name,text in texts.items():
    (root/'Books'/name).write_text(text)
shutil.copy(here/'Fadian.swift',root)
shutil.copy(here/'README.md',root)
docs = root/'Notices'
docs.mkdir()
for src in [demo/'games'/'tarot'/'来源.md',args.source/'LICENSE',*args.source.glob('LICENSE-*.md'),*demo.glob('**/OFL.txt')]:
    if src.is_file():shutil.copy(src,docs)
assert (docs/'OFL.txt').exists(), '缺少字体许可'
def plist(filename,obj):
    (root/filename).write_bytes(plistlib.dumps(obj,sort_keys=False))
plist('Fadian.entitlements',{'com.apple.security.app-sandbox':True,'com.apple.security.files.user-selected.read-write':True})
plist('PrivacyInfo.xcprivacy',{'NSPrivacyTracking':False,'NSPrivacyTrackingDomains':[],'NSPrivacyCollectedDataTypes':[],'NSPrivacyAccessedAPITypes':[]})
assets=root/'Assets.xcassets'
icons=assets/'AppIcon.appiconset'
icons.mkdir(parents=True)
def catalog(folder,**values):
    (folder/'Contents.json').write_text(json.dumps(dict(info=dict(author='xcode',version=1),**values),indent=2))
catalog(assets)
images=[]
def icon(platform,pt,scale=1):
    source=here.parent/'应用图标'/('master-square-1024.png' if platform=='ios' else 'master-round-1024.png')
    name=f'{platform}-{pt}-{scale}.png'
    px=str(pt*scale)
    subprocess.run(['sips','-s','format','png','-z',px,px,str(source),'--out',str(icons/name)],check=True,stdout=subprocess.DEVNULL)
    images.append(dict(size=f'{pt}x{pt}',filename=name,**(dict(idiom='universal',platform='ios') if platform=='ios' else dict(idiom='mac',scale=str(scale)+'x'))))
icon('ios',1024)
for pt in [16,32,128,256,512]:
    for scale in [1,2]:icon('mac',pt,scale)
catalog(icons,images=images)
# OpenStep property list. This single target supports iPhone, iPad and native macOS.
p=root/'Fadian.xcodeproj'
p.mkdir()
def uid(n):return '%024X'%n
objects={}
def item(n,isa,**kw):objects[uid(n)]=dict(isa=isa,**kw)
def fmt(v):
    if isinstance(v,list):return '('+''.join(fmt(i)+',' for i in v)+')'
    if isinstance(v,dict):return '{ '+' '.join(f'{json.dumps(k)} = {fmt(x)};' for k,x in v.items())+' }'
    if isinstance(v,int):return str(v)
    return v if re.fullmatch('[0-9A-F]{24}',v) else json.dumps(v,ensure_ascii=False)
for i,(name,kind) in enumerate([('Fadian.swift','sourcecode.swift'),('Books','folder'),('Assets.xcassets','folder.assetcatalog'),('PrivacyInfo.xcprivacy','text.xml'),('Notices','folder'),('Fadian.entitlements','text.plist.entitlements')],10):
    item(i,'PBXFileReference',lastKnownFileType=kind,path=name,sourceTree='<group>')
    if i!=15:item(i+10,'PBXBuildFile',fileRef=uid(i))
item(30,'PBXFileReference',explicitFileType='wrapper.application',path='Fadian.app',sourceTree='BUILT_PRODUCTS_DIR',includeInIndex=0)
item(31,'PBXGroup',children=[uid(30)],name='Products',sourceTree='<group>')
item(32,'PBXGroup',children=[uid(i) for i in range(10,16)]+[uid(31)],sourceTree='<group>')
for k,t,choices in [(33,'Sources',[20]),(34,'Frameworks',[]),(35,'Resources',[21,22,23,24])]:
    item(k,'PBX'+t+'BuildPhase',buildActionMask=2147483647,files=[uid(i) for i in choices],runOnlyForDeploymentPostprocessing=0)
item(36,'PBXNativeTarget',buildConfigurationList=uid(38),buildPhases=[uid(i) for i in (33,34,35)],buildRules=[],dependencies=[],name='Fadian',productName='Fadian',productReference=uid(30),productType='com.apple.product-type.application')
for i in range(2):
    item(37+i,'XCConfigurationList',buildConfigurations=[uid(40+2*i),uid(41+2*i)],defaultConfigurationIsVisible=0,defaultConfigurationName='Release')
for i,mode in enumerate(['Debug','Release']):
    item(40+i,'XCBuildConfiguration',name=mode,buildSettings=dict(CLANG_ENABLE_MODULES='YES',SWIFT_VERSION='5.0',SWIFT_OPTIMIZATION_LEVEL='-Onone' if not i else '-O',DEBUG_INFORMATION_FORMAT='dwarf' if not i else 'dwarf-with-dsym'))
    opts=dict(PRODUCT_NAME='Fadian',PRODUCT_BUNDLE_IDENTIFIER='cn.fadian.notes',CODE_SIGN_STYLE='Automatic',GENERATE_INFOPLIST_FILE='YES',
              INFOPLIST_KEY_CFBundleDisplayName='法典笔记',INFOPLIST_KEY_LSApplicationCategoryType='public.app-category.education',
              MARKETING_VERSION='1.1.0',CURRENT_PROJECT_VERSION='8',ASSETCATALOG_COMPILER_APPICON_NAME='AppIcon',
              SUPPORTED_PLATFORMS='iphoneos iphonesimulator macosx',SDKROOT='auto',SUPPORTS_MACCATALYST='NO',TARGETED_DEVICE_FAMILY='1,2',
              IPHONEOS_DEPLOYMENT_TARGET='16.0',MACOSX_DEPLOYMENT_TARGET='13.0',ENABLE_HARDENED_RUNTIME='YES')
    opts['CODE_SIGN_ENTITLEMENTS[sdk=macosx*]']='Fadian.entitlements'
    opts['ENABLE_APP_SANDBOX[sdk=macosx*]']='YES'
    for suffix in ['iphoneos*','iphonesimulator*']:
        for key in ['UILaunchScreen_Generation','UIApplicationSceneManifest_Generation','UIApplicationSupportsIndirectInputEvents']:
            opts['INFOPLIST_KEY_'+key+'[sdk='+suffix+']']='YES'
        opts['INFOPLIST_KEY_UISupportedInterfaceOrientations[sdk='+suffix+']']='UIInterfaceOrientationPortrait UIInterfaceOrientationPortraitUpsideDown UIInterfaceOrientationLandscapeLeft UIInterfaceOrientationLandscapeRight'
    item(42+i,'XCBuildConfiguration',name=mode,buildSettings=opts)
item(1,'PBXProject',attributes=dict(BuildIndependentTargetsInParallel='YES'),buildConfigurationList=uid(37),compatibilityVersion='Xcode 14.0',developmentRegion='zh-Hans',hasScannedForEncodings=0,knownRegions=['zh-Hans','en','Base'],mainGroup=uid(32),productRefGroup=uid(31),projectDirPath='',projectRoot='',targets=[uid(36)])
(p/'project.pbxproj').write_text('// !$*UTF8*$!\n'+fmt(dict(archiveVersion=1,classes={},objectVersion=56,objects=objects,rootObject=uid(1)))+'\n')
for path in (p/'project.pbxproj',root/'PrivacyInfo.xcprivacy',root/'Fadian.entitlements'):
    subprocess.run(['plutil','-lint',str(path)],check=True)
archive=root.with_name(root.name+'.zip')
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=8) as z:
    for path in sorted(root.rglob('*')):
        if path.is_file() and not path.name.startswith('.'):z.write(path,path.relative_to(root.parent))
archive.with_name(archive.name+'.sha256').write_text(hashlib.sha256(archive.read_bytes()).hexdigest()+'  '+archive.name+'\n')
print(archive)

