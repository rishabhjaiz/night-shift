# How Tirion worked on apps/api/src/services/data-provider/data-provider.service.ts, S1143, try 1

Times are in UTC.

## 00:07:34 Action (read_slice)

```
{
  "path": "apps/api/src/services/data-provider/data-provider.service.ts",
  "start_line": 320,
  "end_line": 480
}
```

## 00:07:34 Result (read_slice)

```
apps/api/src/services/data-provider/data-provider.service.ts lines 320-480, bytes 9976-14203 of 30556
320	            );
	          }
	        );
	
	        // A custom asset profile of the import is created after the
	        // validation, thus the data provider cannot resolve it yet
	        if (
	          (dataSource === DataSource.MANUAL && type === 'BUY') ||
	          assetProfileInImport?.dataSource === DataSource.MANUAL ||
	          (type && NON_INVESTMENT_ACTIVITY_TYPES.includes(type))
330	        ) {
	          assetProfiles[assetProfileIdentifier] = {
	            ...omit(assetProfileInImport ?? {}, [
	              'dataSource',
	              'marketData',
	              'symbol'
	            ]),
	            dataSource,
	            symbol,
	            currency: assetProfileInImport?.currency ?? currency,
340	            name: assetProfileInImport?.name ?? symbol
	          };
	
	          continue;
	        }
	
	        let assetProfile: Partial<SymbolProfile> = { currency };
	
	        try {
	          assetProfile = (
350	            await this.getAssetProfiles([
	              {
	                dataSource,
	                symbol
	              }
	            ])
	          )?.[assetProfileIdentifier];
	        } catch {}
	
	        if (!assetProfile?.name) {
360	          throw new ImportValidationError(
	            `${activityPath}.symbol ("${symbol}") cannot be resolved by the data source ("${maskedDataSource}")`
	          );
	        }
	
	        a
[shortened]
```

## 00:07:37 Thinking

I'm checking that the try block has no early returns, so the method always reaches the point where the response gets assigned. I'm also confirming the logger call is fine even when the error has no message, since passing undefined is acceptable and matches how errors without a message were handled before. The only leftover risk I'm noting is a message getter that throws, which I consider negligible.

## 00:07:37 Action (apply_patch)

```
{
  "operations": [
    {
      "kind": "search_replace",
      "path": "apps/api/src/services/data-provider/data-provider.service.ts",
      "search": "      this.logger.error(error.message);\n    } finally {\n      return response;\n    }\n  }",
      "replace": "      this.logger.error(error?.message);\n    }\n\n    return response;\n  }"
    }
  ],
  "then_run": "git diff; git status --short"
}
```

## 00:07:37 Result (apply_patch)

```
M data-provider.service.ts +3 -3 (lines 458, 460-461)

then_run "git diff; git status --short":
Exit code: 0
output shaped as git_diff
Output:
1 file changed, +3 -3
apps/api/src/services/data-provider/data-provider.service.ts | +3 -3

apps/api/src/services/data-provider/data-provider.service.ts
@@ -455,10 +455,10 @@ export class DataProviderService implements OnModuleInit {
         return r;
       }, {});
     } catch (error) {
-      this.logger.error(error.message);
-    } finally {
-      return response;
+      this.logger.error(error?.message);
     }
+
+    return response;
   }
 
   public async getHistoricalRaw({

[output after the diff]
 M apps/api/src/services/data-provider/data-provider.service.ts
```

## 00:07:37 Action (shell)

```
git diff; git status --short
```

## 00:07:37 Result (shell)

```
Exit code: 0
output shaped as git_diff
Output:
1 file changed, +3 -3
apps/api/src/services/data-provider/data-provider.service.ts | +3 -3

apps/api/src/services/data-provider/data-provider.service.ts
@@ -455,10 +455,10 @@ export class DataProviderService implements OnModuleInit {
         return r;
       }, {});
     } catch (error) {
-      this.logger.error(error.message);
-    } finally {
-      return response;
+      this.logger.error(error?.message);
     }
+
+    return response;
   }
 
   public async getHistoricalRaw({

[output after the diff]
 M apps/api/src/services/data-provider/data-provider.service.ts
```
