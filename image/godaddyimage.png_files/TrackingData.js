/**
 * Initializes the tracking data.
 */
function initTrackingData() {
  const trackingData = (function() {
    let initialized = false;
    const loggedImpressions = new Set();
    const siteSearch = document.querySelector('[data-cy="site-search"]');
    const plpSection = document.querySelector('[data-cy="product-listing-section"]');

    let siteSearchResultsImpressionCounter = 0;

    const instance = {
      getState: () => ({
        initialized,
        siteSearch,
        plpSection,
        siteSearchResultsImpressionCounter,
        loggedImpressions
      }),
      init,
      updatedTrackingNameInEid,
      updatePromoId,
      logEidImpression,
      addTrackedElement,
      setTrackingNamesForClickElements,
      renderTrackingAttrs,
      setTrackIndexes,
      getCustomProperties,
      mutationHandler,
      intersectionHandler,
      getParentsTrackName
    };

    // Setup IntersectionObserver and MutationObserver Objects
    const iObserver = new IntersectionObserver(intersectionHandler);
    const mObserver = new MutationObserver(mutationHandler);

    /**
     * Retrieves custom properties from the given element's data-tdata attribute.
     *
     * @param {HTMLElement} ele - The element from which to retrieve custom properties.
     * @returns {Object} - An object containing the custom properties extracted from the element's data-tdata attribute.
     */
    function getCustomProperties(ele) {
      const tdataStr = ele.getAttribute('data-tdata');
      const tdata = tdataStr.split('^');

      const customProperties = {};
      for (const prop of tdata) {
        const [key, value] = prop.split(',');
        customProperties[key] = value;
      }
      return customProperties;
    }

    /**
     * Updates the tracking name in the data-eid attribute of the given element.
     *
     * @param {HTMLElement} ele - The element to update the tracking name in.
     * @param {string} trackingName - The new tracking name to set.
     * @returns {void}
     */
    function updatedTrackingNameInEid(ele, trackingName) {
      if (ele) {
        const existingEid = ele.getAttribute('data-eid');
        if (existingEid) {
          trackingName = trackingName.toLowerCase().replace(/ |-|#/g, '_');
          const lastDot = existingEid.lastIndexOf('.');
          const action = existingEid.substring(lastDot);
          const eidWithoutAction = existingEid.substring(0, lastDot);
          const lastButOneDot = eidWithoutAction.lastIndexOf('.');
          const finalEid = eidWithoutAction.substring(0, lastButOneDot + 1) + trackingName + action;
          ele.setAttribute('data-eid', finalEid);
          ele.setAttribute('data-track-name', trackingName);

          if (ele.hasAttribute('data-promo-name')) {
            ele.setAttribute('data-promo-name', trackingName);
            ele.setAttribute('data-creative-name', trackingName);
          }
        }
      }
    }

    /**
     * Updates the promo ID attribute of an element.
     *
     * @param {HTMLElement} ele - The element to update the promo ID for.
     * @param {string} [trackingId] - The tracking ID to use for updating the promo ID. If not provided, the element's ID attribute will be used.
     * @returns {void}
     */
    function updatePromoId(ele, trackingId) {
      if (ele) {
        const elementId = trackingId ? trackingId : ele.getAttribute('id');

        if (elementId && ele.hasAttribute('data-promo-id')) {
          let id;
          if (elementId.startsWith('id-')) {
            id = elementId.substring(3);
          } else {
            id = elementId;
          }
          ele.setAttribute('data-promo-id', id);
        }
      }
    }

    /**
     * Logs an impression event for the given element.
     *
     * @param {HTMLElement} element - The element for which to log the impression event.
     * @returns {void}
     */
    function logEidImpression(element) {
      let eleEid = element?.dataset?.eid;
      const eleTrackName = element.getAttribute('data-track-name');
      if (eleEid) {
        if ((eleTrackName === 'sitesearch_results') || (eleTrackName === 'sitesearch_noresults')) {
          siteSearchResultsImpressionCounter++;
          eleEid = eleEid.replace(
            'results',
            `results_${siteSearchResultsImpressionCounter}`
          );
          element.setAttribute('data-eid', eleEid);
        }

        const eidDataAttributes = {
          eid: eleEid.replace(/\.click$/, '.impression'),
          type: 'impression'
        };

        if (element.hasAttribute('data-tdata')) {
          eidDataAttributes.custom_properties = getCustomProperties(element);
        }

        window._expDataLayer = window._expDataLayer || [];
        if (!loggedImpressions.has(eidDataAttributes.eid)) {
          window._expDataLayer.push({
            schema: 'add_event',
            data: eidDataAttributes
          });
          loggedImpressions.add(eidDataAttributes.eid);
        }
      }
    }

    /**
     * Mutation Observer Configs
     */
    const siteSearchMConfig = {
      attributes: true,
      attributeFilter: ['data-tdata'],
      subtree: true,
    };

    const plpMConfig = {
      attributes: true,
      attributeOldValue: true
    };

    let foundDropdownPillMenu = false;

    const dropdownPillMenuMConfig = {
      attributes: true,
      attributeFilter: ['data-track-name'],
      attributeOldValue: true
    };

    const bodyObserver = new MutationObserver((mutationRecords) => {
      mutationRecords.forEach(mutation => {
        if (!foundDropdownPillMenu) {
          const dropdownPillMenu = document.querySelector('[data-cy="dropdown-pill-menu"]');
          if (dropdownPillMenu) {
            foundDropdownPillMenu = true;
            bodyObserver.disconnect();
            mObserver.observe(dropdownPillMenu, dropdownPillMenuMConfig);
          }
        }
      });
    });

    bodyObserver.observe(document.body, {
      childList: true,
      subtree: true
    });

    /**
     * Mutation Observer
     */
    function mutationHandler(mutationRecords) {
      mutationRecords.forEach(({
        target,
        attributeName,
        oldValue
      }) => {
        if (target.getAttribute('data-cy') === 'dropdown-pill-menu') {
          const newValue = target.getAttribute(attributeName);
          window._expDataLayer = window._expDataLayer || [];
          window._expDataLayer.push({
            data: {
              eid: `${formatParentsTrackName(getParentsTrackName(target))}.${newValue}.click`,
              type: 'click'
            },
            schema: 'add_event',
            version: 'v2'
          });
          const toggles = document.querySelectorAll('[data-cy="attachment-toggle"]');
          toggles.forEach(ele => {
            ele.addEventListener('click', () => {
              setTrackIndexes(ele);
              renderTrackingAttrs(ele, true);
            }, {
              once: true
            });
          });
        } else if (target.getAttribute('data-cy') === 'product-listing-section') {
          const newValue = target.getAttribute(attributeName);
          if (oldValue !== newValue) {
            const tiles = document.querySelectorAll('[data-cy="product-tile"]');
            tiles.forEach(tile => {
              iObserver.observe(tile);
            });

            const clickables = document.querySelectorAll('[data-cy="product-listing-section"] [data-track-eid-click]');
            clickables.forEach(ele => {
              ele.addEventListener('click', () => {
                setTrackIndexes(ele);
                renderTrackingAttrs(ele, true);
              }, {
                once: true
              })
            });
          }
        } else if (target.closest('[data-cy="site-search"]')) {
          renderTrackingAttrs(target);
          logEidImpression(target);
        }
      });
    }

    /**
     * Mutation Observer - observe node with given config
     */

    if (siteSearch) {
      mObserver.observe(siteSearch, siteSearchMConfig);
    }

    if (plpSection) {
      mObserver.observe(plpSection, plpMConfig);
    }

    /**
     * Intersection Observer
     */
    function intersectionHandler(entries) {
      const {
        setTrackIndexes,
        renderTrackingAttrs
      } = instance;
      window._expDataLayer = window._expDataLayer || [];

      var promoImpression = {
        'schema': 'add_promotion',
        'type': 'impression',
        'data': {}
      };

      const itcPromoAttrs = new Set();
      const promoElementsArray = [];

      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          const element = entry.target;

          setTrackIndexes(element);
          renderTrackingAttrs(element);

          let {
            dataset: {
              trackPromoImpression,
              trackEidImpression,
              promoId,
              promoName,
              tdata,
              creativeName,
              creativeSlot
            }
          } = element;

          iObserver.unobserve(element);

          if (trackEidImpression != null) {
            logEidImpression(element);
          } else if (trackPromoImpression != null && promoId != null) {
            if (tdata) {
              const customProperties = getCustomProperties(element);
              const itcCode = customProperties.item_tracking_code;

              // if ITC is present, use that for creative_name
              creativeName = itcCode;
              itcPromoAttrs.add(itcCode);
            }

            let promoDataAttributes = {
              id: promoId,
              name: promoName,
              creative_name: creativeName,
              creative_slot: creativeSlot,
              eid: `${creativeSlot}.${promoName}.impression`
            };

            if (!loggedImpressions.has(promoDataAttributes.eid)) {
              promoElementsArray.push(promoDataAttributes);
              loggedImpressions.add(promoDataAttributes.eid);
            }
          }
        }
      });

      if (promoElementsArray.length > 0) {
        if (itcPromoAttrs.size > 0) {
          const itcPromoAttrsStr = [...itcPromoAttrs].join('¬');
          promoImpression.data.custom_properties = {
            item_tracking_code: itcPromoAttrsStr
          };
        }

        promoImpression.data.impressions = promoElementsArray;
        window._expDataLayer.push(promoImpression);
      }
    }

    instance.dataHandlers = {
      handlers: [],
      register: function(fn) {
        this.handlers.push(fn);
      },
      renderTrackedElements: function(trackingElements) {
        trackingElements = trackingElements || document.querySelectorAll('[data-track-name]');
        trackingElements.forEach(function(ele) {
          let createTrackAttributes = false;
          dataHandlers.handlers.forEach(function(h) {
            createTrackAttributes = createTrackAttributes || h.hasTrackingAttrs(ele);
          });

          if (createTrackAttributes) {
            ele.setAttribute('data-tracked', '');
            if (ele.hasAttribute('data-track-eid-click')) {
              ele.addEventListener('click', () => {
                setTrackIndexes(ele);
                renderTrackingAttrs(ele);
              }, {
                once: true
              })
            } else {
              iObserver.observe(ele);
            }
          }
        });
      }
    };

    const {
      dataHandlers
    } = instance;

    /**
     * Renders tracking attributes for the given element.
     *
     * @param {HTMLElement} ele - The element to render tracking attributes for.
     * @param {boolean} [reset=false] - Indicates whether to reset the tracking attributes.
     * @returns {void}
     */
    function renderTrackingAttrs(ele, reset = false) {
      const parentsTrackName = formatParentsTrackName(getParentsTrackName(ele, reset));
      dataHandlers.handlers.forEach(function(h) {

        let {
          dataset: {
            tdata,
            trackName,
            trackPromoId
          }
        } = ele;

        const elementTrackName = trackName.toLowerCase().replace(/ |-/g, '_');
        let id = '00000000-0000-0000-0000-000000000000';
        const elementHasId = ele.hasAttribute('id');
        const parentElement = ele.parentElement;
        if (elementHasId || parentElement.classList.contains('swp-react')) {
          const elementId = elementHasId ? ele.getAttribute('id') : parentElement.getAttribute('id');
          if (elementId.startsWith('id-')) {
            id = elementId.substring(3);
          } else {
            id = elementId;
          }
        }

        if (id == '00000000-0000-0000-0000-000000000000' && trackPromoId) {
          id = trackPromoId;
        }

        let itcCode;

        if (tdata) {
          const customProperties = getCustomProperties(ele);
          itcCode = customProperties.item_tracking_code;
        }

        h.setTrackingAttrs(ele, parentsTrackName, elementTrackName, id, itcCode);
      });
    }

    /**
     * Sets the tracking names for click elements.
     *
     * @param {HTMLElement[]} trackingElements - The click elements for which to set the tracking names.
     * @returns {void}
     */
    function setTrackingNamesForClickElements(clickElements) {
      clickElements = clickElements || document.querySelectorAll('a');
      clickElements.forEach(ele => {
        if (!(ele.hasAttribute('data-track-name') || ele.hasAttribute('data-eid') || ele.hasAttribute('data-tcc-ignore')) && ele.hasAttribute('href')) {
          let trackName = '';
          const href = ele.getAttribute('href');
          const lastSlashIndex = href.lastIndexOf('/');
          const queryStringIndex = href.indexOf('?');

          if (ele.hasAttribute('id') && ele.getAttribute('id').startsWith('eid_')) {
            trackName = ele.getAttribute('id').substring(4);
          } else {
            trackName = queryStringIndex > lastSlashIndex ? href.substring(lastSlashIndex + 1, queryStringIndex) :
              href.substring(lastSlashIndex + 1);
          }
          if (trackName.indexOf('#') === 0) {
            trackName = trackName.substring(1);
          }
          ele.setAttribute('data-track-name', trackName + '_link');
          ele.setAttribute('data-track-eid-click', '');
        }
      })
    }

    /**
     * Sets the track indexes for the given element and its ancestors.
     * @param {HTMLElement} ele - The element to set track indexes for.
     * @returns {void}
     */
    function setTrackIndexes(ele) {
      while (ele.parentNode) {
        if (ele?.dataset?.trackIndex) {
          return;
        }
        const siblings = getSiblings(ele);
        if (siblings.length > 1) {
          let index = 1;
          for (let i = 0; i < siblings.length; i++) {
            siblings[i].setAttribute('data-track-index', index++);
          }
        }
        ele = ele.parentNode;
      }
    }

    /**
     * Retrieves the siblings of the given element.
     *
     * @param {HTMLElement} element - The element whose siblings to retrieve.
     * @returns {Array<HTMLElement>} - An array of sibling elements.
     */
    function getSiblings(ele) {
      var siblings = [],
        parentNode = ele.parentNode,
        node = parentNode.firstChild || parentNode.firstElementChild;

      while (node) {
        if (node.nodeType === Node.ELEMENT_NODE && node.hasAttribute('data-track-name')) {
          siblings.push(node);
        }

        node = node.nextSibling || node.nextElementSibling;
      }

      return siblings;
    }

    /**
     * Retrieves the parent track name of the given element.
     *
     * @param {HTMLElement} element - The element for which to retrieve the parent track name.
     * @returns {string} - The parent track name of the element.
     */
    function getParentsTrackName(ele, reset = false) {
      let nameBuilder = '';

      while (ele.parentNode) {
        let {
          dataset: {
            creativeSlot,
            eid,
            trackIndex
          }
        } = ele;

        if (eid != null && reset) {
          eid = null;
        }

        if (creativeSlot != null) {
          nameBuilder = `${creativeSlot}/${ nameBuilder}`;
          return nameBuilder;
        }

        if (eid != null) {
          let slotBuilder = '';
          const substr = eid.split('.');
          for (let i = 0; i < substr.length - 2; i++) {
            slotBuilder += substr[i] + '.'
          }
          slotBuilder = slotBuilder.substring(0, slotBuilder.length - 1);
          nameBuilder = slotBuilder + '/' + nameBuilder;
          return nameBuilder;
        }

        if (trackIndex != null) {
          nameBuilder = `${trackIndex}/${nameBuilder}`;
        }

        if (ele?.parentNode?.dataset?.trackName) {
          nameBuilder = `${ele.parentNode.dataset.trackName}/${nameBuilder}`;
        }

        ele = ele.parentNode;
      }

      return nameBuilder;
    }

    /**
     * Formats the parent track name by concatenating the track names of all parent elements.
     *
     * @param {HTMLElement} element - The element for which to format the parent track name.
     * @returns {string} - The formatted parent track name.
     */
    function formatParentsTrackName(parentsTrackName) {
      return parentsTrackName.toLowerCase().substring(0, parentsTrackName.length - 1).replace(/ |-|#/g, '_');
    }

    /**
     * Handles the updating of the tracking name in the data-eid attribute of an element.
     *
     * @param {HTMLElement} ele - The element to update the tracking name in.
     * @param {string} trackingName - The new tracking name to set.
     * @returns {void}
     */
    const eidHandler = {
      hasTrackingAttrs: function(ele) {
        return (ele.dataset.trackEidClick != null || ele.dataset.trackEidImpression != null);
      },
      setTrackingAttrs: function(ele, name, elementTrackName) {
        if (ele.dataset.trackEidClick != null) {
          ele.setAttribute('data-eid', `${name}.${elementTrackName}.click`);
        }

        // impressions handler
        if (ele.dataset.trackEidImpression != null) {
          ele.setAttribute(
            'data-eid',
            `${name}.${elementTrackName}.impression`
          );
        }
      }
    };

    /**
     * Handles the promotion data for tracking.
     *
     * @param {HTMLElement[]} trackingElements - The elements to track for promotions.
     * @returns {void}
     */
    const promoHandler = {
      hasTrackingAttrs: function(ele) {
        return (ele.dataset.trackPromoClick != null || ele.dataset.trackPromoImpression != null);
      },
      setTrackingAttrs: function(ele, name, elementTrackName, elementId, itcCode) {
        if ((ele.dataset.trackPromoClick != null) || (ele.dataset.trackPromoImpression != null)) {
          ele.setAttribute('data-promo-id', elementId);
          ele.setAttribute('data-promo-name', elementTrackName);
          ele.setAttribute('data-creative-name', elementTrackName);
          ele.setAttribute('data-creative-slot', name);
          ele.removeAttribute('data-track-promo-id');

          if (ele.hasAttribute('data-track-promo-click')) {
            ele.setAttribute('data-track-promo-impression', '');
            ele.setAttribute('data-schema', 'add_promotion');
            ele.setAttribute('data-eid', `${name}.${elementTrackName}.click`);
          }
        }
      }
    };

    dataHandlers.register(eidHandler);
    dataHandlers.register(promoHandler);

    function init() {
      instance.setTrackingNamesForClickElements();
      dataHandlers.renderTrackedElements();
      initialized = true;
    }

    function addTrackedElement(element) {
      if (initialized && element?.hasAttribute('data-track-name') && !element.hasAttribute('data-tracked')) {
        if (element.tagName.toLowerCase() === 'a') {
          instance.setTrackingNamesForClickElements([element]);
        }
        dataHandlers.renderTrackedElements([element]);
      }
    }

    return instance;

  });

  window.cms = window.cms || {};
  window.cms.trackingData = trackingData();
  return window.cms.trackingData;
};

if (!(window?.cms?.deferTrackingInit)) {
  initTrackingData();
  window.cms.trackingData.init();
}

if (typeof module !== 'undefined') {
  module.exports = {
    initTrackingData
  }
}