import os,sys,tempfile
from pathlib import Path
from fastapi.testclient import TestClient
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
os.environ['APP_DB']=str(Path(tempfile.mkdtemp(prefix='regression-'))/'test.db')
os.environ['OWNER_SETUP_TOKEN']='test-only-setup-token-1234567890123'
# Import a private copy of the app, then put back whatever other test modules loaded.
_previous=sys.modules.pop('main',None)
import main
if _previous is not None:
    sys.modules['main']=_previous
OWNER={'username':'qaowner','password':'DemoPassword123!'}
client=TestClient(main.app)
assert client.post('/api/auth/register',json={**OWNER,'setup_token':os.environ['OWNER_SETUP_TOKEN']}).status_code==201
assert client.post('/api/auth/login',json=OWNER).status_code==200

def test_new_document_does_not_inherit_a_deleted_documents_history():
    old=client.post('/api/items',json={'title':'Old','body':'confidential first draft'}).json()
    client.put(f"/api/items/{old['id']}",json={'title':'Old','body':'second draft'})
    assert client.delete(f"/api/items/{old['id']}").status_code==204
    new=client.post('/api/items',json={'title':'New','body':'unrelated'}).json()
    assert client.get(f"/api/documents/{new['id']}/history").json()==[]
